import type { MigrationInterface, QueryRunner } from 'typeorm';

const STATUSES_BEFORE = `'DRAFT', 'SUBMITTED', 'AUTO_APPROVED', 'REFERRED', 'DECLINED',
            'RECOMMENDED', 'ESCALATED', 'APPROVED',
            'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED'`;
const STAFF_ROLES = `'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'`;

/**
 * What edition 2.0 needs for an application to arrive from the borrower's
 * app (ADR-005). Everything here is additive: a system running as edition
 * 1.0 has these columns and never writes them, so one schema serves both.
 */
export class AddChannelIntake1796256000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // The channel identity is a user, so that an application can name who
    // created it, but it is not staff and has no password: it cannot sign
    // in (ADR-005 R5). Every staff user still has a password.
    await queryRunner.query(`
      ALTER TABLE users
        ALTER COLUMN password_hash DROP NOT NULL,
        DROP CONSTRAINT users_role_is_known,
        ADD CONSTRAINT users_role_is_known CHECK (
          role IN (${STAFF_ROLES}, 'CHANNEL_APP')
        ),
        ADD CONSTRAINT users_password_only_for_staff CHECK (
          (role = 'CHANNEL_APP') = (password_hash IS NULL)
        )
    `);

    // The core's own reference for the customer an applicant is (PRD data
    // model: a party is "linked to core customer ID when known"). Filled
    // by the seeding; no two applicants are one customer.
    await queryRunner.query(`
      ALTER TABLE applicants
        ADD COLUMN core_customer_reference text,
        ADD CONSTRAINT applicants_core_customer_is_unique
          UNIQUE (core_customer_reference)
    `);

    // The channel an application came through, and the safe-retry key of
    // one that came from the app. The key is unique: a repeat finds the
    // application first made with it and makes no other (ADR-002 R7).
    // Every existing application was captured by staff.
    await queryRunner.query(`
      ALTER TABLE applications
        ADD COLUMN channel text NOT NULL DEFAULT 'STAFF_ASSISTED',
        ADD COLUMN channel_idempotency_key text,
        ADD CONSTRAINT applications_channel_is_known CHECK (
          channel IN ('STAFF_ASSISTED', 'WHITEBANK_APP')
        ),
        ADD CONSTRAINT applications_channel_key_is_unique
          UNIQUE (channel_idempotency_key),
        ADD CONSTRAINT applications_channel_key_only_for_the_app CHECK (
          (channel = 'WHITEBANK_APP') = (channel_idempotency_key IS NOT NULL)
        ),
        -- 1 to 100 printable ASCII characters.
        ADD CONSTRAINT applications_channel_key_is_well_formed CHECK (
          channel_idempotency_key ~ '^[\\x20-\\x7E]{1,100}$'
        ),
        -- One more status, of edition 2.0: the borrower has accepted and
        -- signed. Like every status from approval on it needs approved
        -- terms: applications_approved_terms_follow_status lists the
        -- statuses that have none, and this is not among them.
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (
            ${STATUSES_BEFORE},
            'READY_FOR_BOOKING'
          )
        )
    `);

    // How an application arrived is a fact about it, not something to
    // correct later.
    await queryRunner.query(`
      CREATE FUNCTION guard_application_channel() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF (NEW.channel, NEW.channel_idempotency_key)
           IS DISTINCT FROM (OLD.channel, OLD.channel_idempotency_key) THEN
          RAISE EXCEPTION 'the channel of an application, and its safe-retry key, cannot be changed'
            USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER applications_keep_their_channel
      BEFORE UPDATE ON applications
      FOR EACH ROW EXECUTE FUNCTION guard_application_channel()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Undoing this would have to invent a past for what edition 2.0 made:
    // an application with no staff member behind it, or in a status the
    // earlier schema does not know. It is refused while any exists.
    const rows = (await queryRunner.query(`
      SELECT count(*)::int AS made FROM applications
      WHERE channel <> 'STAFF_ASSISTED' OR status = 'READY_FOR_BOOKING'
    `)) as { made: number }[];
    const made = rows[0]?.made ?? 0;
    if (made > 0) {
      throw new Error(
        `Cannot undo AddChannelIntake: ${made} application(s) came from the app or are ready for booking. Remove the edition 2.0 data first.`,
      );
    }

    await queryRunner.query(
      'DROP TRIGGER applications_keep_their_channel ON applications',
    );
    await queryRunner.query('DROP FUNCTION guard_application_channel()');
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (${STATUSES_BEFORE})
        ),
        DROP COLUMN channel_idempotency_key,
        DROP COLUMN channel
    `);
    await queryRunner.query(
      'ALTER TABLE applicants DROP COLUMN core_customer_reference',
    );
    // The channel identity made nothing that is left, so it can go, with
    // any history entry or setting that names it.
    await queryRunner.query(`DELETE FROM users WHERE role = 'CHANNEL_APP'`);
    await queryRunner.query(`
      ALTER TABLE users
        DROP CONSTRAINT users_password_only_for_staff,
        DROP CONSTRAINT users_role_is_known,
        ADD CONSTRAINT users_role_is_known CHECK (role IN (${STAFF_ROLES})),
        ALTER COLUMN password_hash SET NOT NULL
    `);
  }
}
