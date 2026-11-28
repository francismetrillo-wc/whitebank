import type { MigrationInterface, QueryRunner } from 'typeorm';

const STATUSES_BEFORE = `'DRAFT', 'SUBMITTED', 'AUTO_APPROVED', 'REFERRED', 'DECLINED',
            'RECOMMENDED', 'ESCALATED', 'APPROVED'`;
const BOOKING_STATUSES = `'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED'`;
/** How an adapter talks to its provider (packages/contracts, ProviderMode). */
const PROVIDER_MODES = `'simulated', 'sandbox', 'live'`;

/** The three tables that hold a booked loan: a copy of what the services did. */
const LOAN_TABLES = ['loan_accounts', 'repayment_instalments', 'disbursements'];

export class CreateBookings1796169600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Booking adds three statuses. Each of them needs approved terms: the
    // existing constraint applications_approved_terms_follow_status lists
    // the statuses that have none, and these are not among them.
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (
            ${STATUSES_BEFORE},
            ${BOOKING_STATUSES}
          )
        )
    `);

    // A booking: what is to be booked, who prepared it, who checked it, and
    // how its attempts went. One for an application, with one idempotency
    // key for its whole life (ADR-004 R1). Money in centavos, the rate in
    // basis points a month (ADR-001 R1, R2).
    await queryRunner.query(`
      CREATE TABLE bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        idempotency_key uuid NOT NULL,
        amount_centavos bigint NOT NULL,
        tenor_months integer NOT NULL,
        monthly_rate_bp integer NOT NULL,
        made_by_user_id uuid NOT NULL REFERENCES users (id),
        made_at timestamptz NOT NULL,
        checked_by_user_id uuid REFERENCES users (id),
        checked_at timestamptz,
        attempts integer NOT NULL DEFAULT 0,
        last_failure_service text,
        last_failure_kind text,
        last_failure_mode text,
        last_failed_at timestamptz,
        CONSTRAINT bookings_one_per_application UNIQUE (application_id),
        CONSTRAINT bookings_key_is_unique UNIQUE (idempotency_key),
        CONSTRAINT bookings_terms_are_valid CHECK (
          amount_centavos > 0 AND tenor_months > 0 AND monthly_rate_bp >= 0
        ),
        CONSTRAINT bookings_check_is_whole CHECK (
          (checked_by_user_id IS NULL) = (checked_at IS NULL)
        ),
        -- Maker-checker, by user id (ADR-002 R3): whoever prepared a
        -- booking does not check it.
        CONSTRAINT bookings_maker_does_not_check CHECK (
          checked_by_user_id IS NULL OR checked_by_user_id <> made_by_user_id
        ),
        -- An attempt is made by a check or after one: no attempt without a
        -- check, and no check without the attempt it made.
        CONSTRAINT bookings_attempts_follow_the_check CHECK (
          attempts >= 0 AND (attempts = 0) = (checked_by_user_id IS NULL)
        ),
        -- The latest failure: which service, how, in which mode, and when.
        -- All four, or none.
        CONSTRAINT bookings_failure_is_whole CHECK (
          num_nulls(
            last_failure_service, last_failure_kind,
            last_failure_mode, last_failed_at
          ) IN (0, 4)
        ),
        CONSTRAINT bookings_failure_is_known CHECK (
          last_failure_service IN ('CORE_BANKING', 'DISBURSEMENT')
          AND last_failure_kind IN ('NO_ANSWER', 'DISAGREED')
          AND last_failure_mode IN (${PROVIDER_MODES})
        ),
        CONSTRAINT bookings_failure_follows_an_attempt CHECK (
          last_failure_service IS NULL OR attempts > 0
        )
      )
    `);

    // A booking changes as it is checked and attempted, so its guard is
    // narrower than "nothing may change", as a recommendation's is. What an
    // attempt sends must be the same every time: the key, the terms and the
    // maker never change. The check is written once, the count of attempts
    // never goes down, a failure once recorded is never cleared, and a
    // booking is never removed. The owner of the table can still disable
    // these triggers with a separate, deliberate statement.
    await queryRunner.query(`
      CREATE FUNCTION guard_booking() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP <> 'UPDATE' THEN
          RAISE EXCEPTION 'bookings are permanent: % is not allowed', TG_OP
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF (
          NEW.id, NEW.tenant_id, NEW.application_id, NEW.idempotency_key,
          NEW.amount_centavos, NEW.tenor_months, NEW.monthly_rate_bp,
          NEW.made_by_user_id, NEW.made_at
        ) IS DISTINCT FROM (
          OLD.id, OLD.tenant_id, OLD.application_id, OLD.idempotency_key,
          OLD.amount_centavos, OLD.tenor_months, OLD.monthly_rate_bp,
          OLD.made_by_user_id, OLD.made_at
        ) THEN
          RAISE EXCEPTION 'bookings are permanent: the key, the terms and the maker of a booking cannot be changed'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.checked_by_user_id IS NOT NULL AND (
          NEW.checked_by_user_id, NEW.checked_at
        ) IS DISTINCT FROM (
          OLD.checked_by_user_id, OLD.checked_at
        ) THEN
          RAISE EXCEPTION 'bookings are permanent: a check is recorded once'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF NEW.attempts < OLD.attempts THEN
          RAISE EXCEPTION 'bookings are permanent: the count of attempts cannot go down'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.last_failure_service IS NOT NULL
           AND NEW.last_failure_service IS NULL THEN
          RAISE EXCEPTION 'bookings are permanent: a recorded failure cannot be cleared'
            USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER bookings_are_permanent
      BEFORE UPDATE OR DELETE ON bookings
      FOR EACH ROW EXECUTE FUNCTION guard_booking()
    `);
    await queryRunner.query(`
      CREATE TRIGGER bookings_cannot_be_emptied
      BEFORE TRUNCATE ON bookings
      FOR EACH STATEMENT EXECUTE FUNCTION guard_booking()
    `);

    // The loan account: lending's copy of the account the core opened, with
    // the core's own reference for it and the totals the core calculated.
    // One for an application (ADR-004 R6).
    await queryRunner.query(`
      CREATE TABLE loan_accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        booking_id uuid NOT NULL REFERENCES bookings (id),
        account_reference text NOT NULL,
        provider text NOT NULL,
        mode text NOT NULL,
        principal_centavos bigint NOT NULL,
        tenor_months integer NOT NULL,
        monthly_rate_bp integer NOT NULL,
        interest_centavos bigint NOT NULL,
        total_repayable_centavos bigint NOT NULL,
        opened_on date NOT NULL,
        booked_at timestamptz NOT NULL,
        CONSTRAINT loan_accounts_one_per_application UNIQUE (application_id),
        CONSTRAINT loan_accounts_one_per_booking UNIQUE (booking_id),
        CONSTRAINT loan_accounts_reference_is_unique UNIQUE (account_reference),
        CONSTRAINT loan_accounts_mode_is_known CHECK (
          mode IN (${PROVIDER_MODES})
        ),
        CONSTRAINT loan_accounts_terms_are_valid CHECK (
          principal_centavos > 0 AND tenor_months > 0
          AND monthly_rate_bp >= 0 AND interest_centavos >= 0
        ),
        CONSTRAINT loan_accounts_total_adds_up CHECK (
          total_repayable_centavos = principal_centavos + interest_centavos
        )
      )
    `);
    await queryRunner.query(`
      CREATE TABLE repayment_instalments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        loan_account_id uuid NOT NULL REFERENCES loan_accounts (id),
        number integer NOT NULL,
        due_date date NOT NULL,
        principal_centavos bigint NOT NULL,
        interest_centavos bigint NOT NULL,
        amount_centavos bigint NOT NULL,
        CONSTRAINT repayment_instalments_one_per_number UNIQUE (loan_account_id, number),
        CONSTRAINT repayment_instalments_number_is_positive CHECK (number > 0),
        CONSTRAINT repayment_instalments_parts_are_not_negative CHECK (
          principal_centavos >= 0 AND interest_centavos >= 0
        ),
        CONSTRAINT repayment_instalments_amount_adds_up CHECK (
          amount_centavos = principal_centavos + interest_centavos
        )
      )
    `);
    // The disbursement: lending's copy of the one release of the funds.
    await queryRunner.query(`
      CREATE TABLE disbursements (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        loan_account_id uuid NOT NULL REFERENCES loan_accounts (id),
        idempotency_key uuid NOT NULL,
        disbursement_reference text NOT NULL,
        provider text NOT NULL,
        mode text NOT NULL,
        amount_centavos bigint NOT NULL,
        released_at timestamptz NOT NULL,
        CONSTRAINT disbursements_one_per_application UNIQUE (application_id),
        CONSTRAINT disbursements_one_per_loan_account UNIQUE (loan_account_id),
        CONSTRAINT disbursements_key_is_unique UNIQUE (idempotency_key),
        CONSTRAINT disbursements_reference_is_unique UNIQUE (disbursement_reference),
        CONSTRAINT disbursements_mode_is_known CHECK (
          mode IN (${PROVIDER_MODES})
        ),
        CONSTRAINT disbursements_amount_is_positive CHECK (amount_centavos > 0)
      )
    `);

    // A booked loan's records are permanent, like the case history and the
    // decision records: written once, never changed, removed or emptied.
    await queryRunner.query(`
      CREATE FUNCTION refuse_loan_record_change() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION '% is permanent: % is not allowed', TG_TABLE_NAME, TG_OP
          USING ERRCODE = 'restrict_violation';
      END;
      $$
    `);
    for (const table of LOAN_TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER ${table}_is_permanent
        BEFORE UPDATE OR DELETE ON ${table}
        FOR EACH ROW EXECUTE FUNCTION refuse_loan_record_change()
      `);
      await queryRunner.query(`
        CREATE TRIGGER ${table}_cannot_be_emptied
        BEFORE TRUNCATE ON ${table}
        FOR EACH STATEMENT EXECUTE FUNCTION refuse_loan_record_change()
      `);
    }

    // What the two simulated services remember: one row for each
    // idempotency key, which is what makes a repeated call return the first
    // call's work (ADR-004 R3). These tables are the simulators' own; no
    // lending module reads them.
    await queryRunner.query(`
      CREATE FUNCTION simulated_reference(prefix text, number bigint) RETURNS text
      LANGUAGE sql IMMUTABLE AS $$
        SELECT prefix || lpad(number::text, greatest(6, length(number::text)), '0')
      $$
    `);
    await queryRunner.query('CREATE SEQUENCE simulated_core_account_numbers');
    await queryRunner.query(`
      CREATE TABLE simulated_core_accounts (
        idempotency_key text PRIMARY KEY,
        tenant_id text NOT NULL DEFAULT 'whitebank',
        account_reference text NOT NULL UNIQUE
          DEFAULT simulated_reference('LN-', nextval('simulated_core_account_numbers')),
        application_reference text NOT NULL,
        borrower_reference text NOT NULL,
        principal_centavos bigint NOT NULL,
        tenor_months integer NOT NULL,
        monthly_rate_bp integer NOT NULL,
        interest_centavos bigint NOT NULL,
        total_repayable_centavos bigint NOT NULL,
        opened_on date NOT NULL,
        -- The account's whole schedule in one value, so that an account and
        -- its schedule become visible to another call together.
        schedule jsonb NOT NULL
      )
    `);
    await queryRunner.query(`
      ALTER SEQUENCE simulated_core_account_numbers
      OWNED BY simulated_core_accounts.account_reference
    `);
    await queryRunner.query('CREATE SEQUENCE simulated_disbursement_numbers');
    await queryRunner.query(`
      CREATE TABLE simulated_disbursements (
        idempotency_key text PRIMARY KEY,
        tenant_id text NOT NULL DEFAULT 'whitebank',
        disbursement_reference text NOT NULL UNIQUE
          DEFAULT simulated_reference('DSB-', nextval('simulated_disbursement_numbers')),
        account_reference text NOT NULL,
        amount_centavos bigint NOT NULL,
        released_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query(`
      ALTER SEQUENCE simulated_disbursement_numbers
      OWNED BY simulated_disbursements.disbursement_reference
    `);

    // The two new services can be made to fail on their next call too.
    await queryRunner.query(`
      ALTER TABLE simulator_settings
        DROP CONSTRAINT simulator_settings_service_is_known,
        ADD CONSTRAINT simulator_settings_service_is_known CHECK (
          service IN ('CREDIT_BUREAU', 'SCREENING', 'CORE_BANKING', 'DISBURSEMENT')
        )
    `);
    await queryRunner.query(`
      INSERT INTO simulator_settings (service)
      VALUES ('CORE_BANKING'), ('DISBURSEMENT')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // The tables first: lending's, then the simulators'. Dropping a table
    // drops its triggers and the sequence it owns.
    await queryRunner.query('DROP TABLE disbursements');
    await queryRunner.query('DROP TABLE repayment_instalments');
    await queryRunner.query('DROP TABLE loan_accounts');
    await queryRunner.query('DROP TABLE bookings');
    await queryRunner.query('DROP FUNCTION refuse_loan_record_change');
    await queryRunner.query('DROP FUNCTION guard_booking');
    await queryRunner.query('DROP TABLE simulated_disbursements');
    await queryRunner.query('DROP TABLE simulated_core_accounts');
    await queryRunner.query('DROP FUNCTION simulated_reference');

    // Without booking, an application that was booked, or on its way to
    // being booked, is one that is approved: by an approver when it has a
    // recommendation that was approved, by the policy otherwise. Its
    // approved terms stay, as the earlier constraint requires of both.
    await queryRunner.query(`
      UPDATE applications AS application
      SET status = CASE
        WHEN EXISTS (
          SELECT 1 FROM recommendations
          WHERE application_id = application.id AND resolution = 'APPROVED'
        ) THEN 'APPROVED'
        ELSE 'AUTO_APPROVED'
      END
      WHERE status IN (${BOOKING_STATUSES})
    `);
    // Only then the narrower list of statuses.
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (
            ${STATUSES_BEFORE}
          )
        )
    `);

    // The two settings rows go before the narrower list of services.
    await queryRunner.query(`
      DELETE FROM simulator_settings
      WHERE service IN ('CORE_BANKING', 'DISBURSEMENT')
    `);
    await queryRunner.query(`
      ALTER TABLE simulator_settings
        DROP CONSTRAINT simulator_settings_service_is_known,
        ADD CONSTRAINT simulator_settings_service_is_known CHECK (
          service IN ('CREDIT_BUREAU', 'SCREENING')
        )
    `);
  }
}
