import type { MigrationInterface, QueryRunner } from 'typeorm';

const STATUSES_BEFORE = `'DRAFT', 'SUBMITTED', 'AUTO_APPROVED', 'REFERRED', 'DECLINED',
            'RECOMMENDED', 'ESCALATED', 'APPROVED',
            'BOOKING_PENDING_CHECK', 'BOOKING_FAILED', 'BOOKED',
            'READY_FOR_BOOKING'`;
/** The statuses with no approved terms, before this migration. */
const NOT_APPROVED_BEFORE = `'DRAFT', 'SUBMITTED', 'REFERRED', 'RECOMMENDED', 'ESCALATED', 'DECLINED'`;
/** How an adapter talks to its provider (packages/contracts, ProviderMode). */
const PROVIDER_MODES = `'simulated', 'sandbox', 'live'`;

/**
 * A loan officer's request for a referred applicant's bank statements, in
 * edition 2.0 (ADR-005 R2): who asked and when, when the borrower's app
 * handed them over, and what the customer profile service's analysis of
 * them said, with what lending compared it with.
 *
 * Additive: a system running as edition 1.0 has the status and the table
 * and never writes either.
 */
export class AddStatementRequests1796515200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // One more status: the application waits for its borrower's
    // statements. It has no approved terms, so it joins the statuses that
    // have none.
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (
            ${STATUSES_BEFORE},
            'STATEMENTS_REQUESTED'
          )
        ),
        DROP CONSTRAINT applications_approved_terms_follow_status,
        ADD CONSTRAINT applications_approved_terms_follow_status CHECK (
          (status IN (${NOT_APPROVED_BEFORE}, 'STATEMENTS_REQUESTED'))
            = (approved_amount_centavos IS NULL)
        )
    `);

    await queryRunner.query(`
      CREATE TABLE statement_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        months integer NOT NULL,
        requested_by uuid NOT NULL REFERENCES users (id),
        requested_at timestamptz NOT NULL,
        -- When the borrower's app handed the statements over.
        received_at timestamptz,
        -- The analysis: what the service gave, what lending compared it
        -- with, and what lending concluded. Money in centavos (ADR-001 R1).
        analysis_result text,
        months_covered integer,
        average_monthly_income_centavos bigint,
        declared_monthly_income_centavos bigint,
        tolerance_percent integer,
        policy_version text,
        account_reference text,
        analysis_provider text,
        analysis_mode text,
        analysed_at timestamptz,
        -- One request for an application, whatever happens to it later.
        CONSTRAINT statement_requests_one_per_application
          UNIQUE (application_id),
        CONSTRAINT statement_requests_months_are_valid CHECK (
          months BETWEEN 1 AND 12
        ),
        CONSTRAINT statement_requests_result_is_known CHECK (
          analysis_result IN ('CONFIRMED', 'NOT_CONFIRMED', 'UNAVAILABLE')
        ),
        -- Received and analysed together: an analysis is recorded, as made
        -- or as not available, in the transaction that records the receipt.
        CONSTRAINT statement_requests_received_with_its_analysis CHECK (
          num_nulls(
            received_at, analysis_result, declared_monthly_income_centavos,
            tolerance_percent, policy_version, analysed_at
          ) IN (0, 6)
        ),
        -- An analysis that was made has every figure of the service's; one
        -- that was not available has none.
        CONSTRAINT statement_requests_figures_follow_the_result CHECK (
          (analysis_result IN ('CONFIRMED', 'NOT_CONFIRMED')
            AND num_nulls(
              months_covered, average_monthly_income_centavos,
              account_reference, analysis_provider, analysis_mode
            ) = 0)
          OR (coalesce(analysis_result, 'UNAVAILABLE') = 'UNAVAILABLE'
            AND num_nulls(
              months_covered, average_monthly_income_centavos,
              account_reference, analysis_provider, analysis_mode
            ) = 5)
        ),
        CONSTRAINT statement_requests_figures_are_valid CHECK (
          months_covered BETWEEN 0 AND months
          AND average_monthly_income_centavos >= 0
          AND declared_monthly_income_centavos > 0
          AND tolerance_percent >= 0
          AND analysis_mode IN (${PROVIDER_MODES})
          AND account_reference ~ '^[\\x20-\\x7E]{1,100}$'
        ),
        -- Confirmed only for every month asked for.
        CONSTRAINT statement_requests_confirmed_covers_every_month CHECK (
          analysis_result <> 'CONFIRMED' OR months_covered = months
        )
      )
    `);

    // A request is what was asked and what came of it. Who asked, for how
    // many months and when never change; a receipt is written once; an
    // analysis that was made is never replaced, and one that was not
    // available is replaced only by one that was made. It is never
    // removed. The owner of the table can still disable the trigger with a
    // separate, deliberate statement.
    await queryRunner.query(`
      CREATE FUNCTION guard_statement_request() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP <> 'UPDATE' THEN
          RAISE EXCEPTION 'statement requests are permanent: % is not allowed', TG_OP
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF (NEW.id, NEW.tenant_id, NEW.application_id, NEW.months,
            NEW.requested_by, NEW.requested_at)
           IS DISTINCT FROM
           (OLD.id, OLD.tenant_id, OLD.application_id, OLD.months,
            OLD.requested_by, OLD.requested_at) THEN
          RAISE EXCEPTION 'statement requests are permanent: who asked, for how many months and when cannot be changed'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.received_at IS NOT NULL AND (
          NEW.received_at, NEW.declared_monthly_income_centavos
        ) IS DISTINCT FROM (
          OLD.received_at, OLD.declared_monthly_income_centavos
        ) THEN
          RAISE EXCEPTION 'statement requests are permanent: a receipt is recorded once'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.analysis_result IN ('CONFIRMED', 'NOT_CONFIRMED') AND (
          NEW.analysis_result, NEW.months_covered,
          NEW.average_monthly_income_centavos, NEW.tolerance_percent,
          NEW.policy_version, NEW.account_reference, NEW.analysis_provider,
          NEW.analysis_mode, NEW.analysed_at
        ) IS DISTINCT FROM (
          OLD.analysis_result, OLD.months_covered,
          OLD.average_monthly_income_centavos, OLD.tolerance_percent,
          OLD.policy_version, OLD.account_reference, OLD.analysis_provider,
          OLD.analysis_mode, OLD.analysed_at
        ) THEN
          RAISE EXCEPTION 'statement requests are permanent: an analysis that was made cannot be changed'
            USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER statement_requests_are_permanent
      BEFORE UPDATE OR DELETE ON statement_requests
      FOR EACH ROW EXECUTE FUNCTION guard_statement_request()
    `);
    await queryRunner.query(`
      CREATE TRIGGER statement_requests_cannot_be_emptied
      BEFORE TRUNCATE ON statement_requests
      FOR EACH STATEMENT EXECUTE FUNCTION guard_statement_request()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Undoing this would have to invent a past for an application that
    // waits for statements, or forget that one was asked for them. It is
    // refused while either exists.
    const rows = (await queryRunner.query(`
      SELECT
        (SELECT count(*)::int FROM statement_requests)
        + (SELECT count(*)::int FROM applications
           WHERE status = 'STATEMENTS_REQUESTED') AS made
    `)) as { made: number }[];
    const made = rows[0]?.made ?? 0;
    if (made > 0) {
      throw new Error(
        `Cannot undo AddStatementRequests: ${made} statement request(s) or waiting application(s) exist. Remove the edition 2.0 data first.`,
      );
    }
    await queryRunner.query(
      'DROP TRIGGER statement_requests_cannot_be_emptied ON statement_requests',
    );
    await queryRunner.query(
      'DROP TRIGGER statement_requests_are_permanent ON statement_requests',
    );
    await queryRunner.query('DROP TABLE statement_requests');
    await queryRunner.query('DROP FUNCTION guard_statement_request()');
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (${STATUSES_BEFORE})
        ),
        DROP CONSTRAINT applications_approved_terms_follow_status,
        ADD CONSTRAINT applications_approved_terms_follow_status CHECK (
          (status IN (${NOT_APPROVED_BEFORE}))
            = (approved_amount_centavos IS NULL)
        )
    `);
  }
}
