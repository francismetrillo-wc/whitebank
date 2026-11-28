import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The statuses in which nothing has been approved yet, or ever will be. */
const NOT_APPROVED = `'DRAFT', 'SUBMITTED', 'REFERRED', 'RECOMMENDED', 'ESCALATED', 'DECLINED'`;

export class CreateRecommendations1796083200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // The review of a referral adds three statuses.
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN (
            'DRAFT', 'SUBMITTED', 'AUTO_APPROVED', 'REFERRED', 'DECLINED',
            'RECOMMENDED', 'ESCALATED', 'APPROVED'
          )
        )
    `);

    // What an application was approved at: the one answer to "what may be
    // booked". Money in centavos, the rate in basis points a month
    // (ADR-001 R1, R2).
    await queryRunner.query(`
      ALTER TABLE applications
        ADD COLUMN approved_amount_centavos bigint,
        ADD COLUMN approved_tenor_months integer,
        ADD COLUMN approved_monthly_rate_bp integer,
        ADD COLUMN approved_grade text
    `);
    // Applications approved automatically before this column existed take
    // the terms and the price their latest decision recommended.
    await queryRunner.query(`
      UPDATE applications AS application
      SET approved_amount_centavos =
            (decision.result -> 'recommendedTerms' ->> 'amountCentavos')::bigint,
          approved_tenor_months =
            (decision.result -> 'recommendedTerms' ->> 'tenorMonths')::integer,
          approved_monthly_rate_bp =
            (decision.result -> 'pricing' ->> 'monthlyRateBp')::integer,
          approved_grade = decision.result -> 'pricing' ->> 'grade'
      FROM decision_records AS decision
      WHERE application.status = 'AUTO_APPROVED'
        AND decision.application_id = application.id
        AND decision.sequence = (
          SELECT max(sequence) FROM decision_records
          WHERE application_id = application.id
        )
    `);
    await queryRunner.query(`
      ALTER TABLE applications
        -- All four, or none.
        ADD CONSTRAINT applications_approved_terms_are_whole CHECK (
          num_nulls(
            approved_amount_centavos, approved_tenor_months,
            approved_monthly_rate_bp, approved_grade
          ) IN (0, 4)
        ),
        ADD CONSTRAINT applications_approved_terms_are_valid CHECK (
          approved_amount_centavos > 0
          AND approved_tenor_months > 0
          AND approved_monthly_rate_bp >= 0
          AND approved_grade IN ('A', 'B', 'C')
        ),
        -- Set from approval on, by a policy or by a person; empty before.
        ADD CONSTRAINT applications_approved_terms_follow_status CHECK (
          (status IN (${NOT_APPROVED})) = (approved_amount_centavos IS NULL)
        )
    `);

    // What a loan officer recommended on a referral, and how it ended. The
    // constraints keep a row coherent whatever code writes it.
    await queryRunner.query(`
      CREATE TABLE recommendations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        sequence integer NOT NULL,
        decision_record_id uuid NOT NULL REFERENCES decision_records (id),
        outcome text NOT NULL,
        amount_centavos bigint,
        tenor_months integer,
        counter_offer boolean NOT NULL,
        is_override boolean NOT NULL,
        reason_code text,
        rationale text,
        recommended_by_user_id uuid NOT NULL REFERENCES users (id),
        recommended_at timestamptz NOT NULL,
        escalated_by_user_id uuid REFERENCES users (id),
        escalated_at timestamptz,
        resolution text,
        resolved_by_user_id uuid REFERENCES users (id),
        resolved_at timestamptz,
        resolution_reason_code text,
        resolution_note text,
        CONSTRAINT recommendations_one_per_number UNIQUE (application_id, sequence),
        CONSTRAINT recommendations_sequence_is_positive CHECK (sequence > 0),
        CONSTRAINT recommendations_outcome_is_known CHECK (
          outcome IN ('APPROVE', 'DECLINE')
        ),
        -- An approval has both terms; a decline has neither.
        CONSTRAINT recommendations_terms_follow_outcome CHECK (
          (outcome = 'APPROVE') = (amount_centavos IS NOT NULL)
          AND (outcome = 'APPROVE') = (tenor_months IS NOT NULL)
        ),
        CONSTRAINT recommendations_terms_are_positive CHECK (
          amount_centavos > 0 AND tenor_months > 0
        ),
        -- A recommendation that differs from the system's says why.
        CONSTRAINT recommendations_override_has_reason CHECK (
          NOT is_override OR (reason_code IS NOT NULL AND rationale IS NOT NULL)
        ),
        CONSTRAINT recommendations_decline_is_override CHECK (
          outcome <> 'DECLINE' OR is_override
        ),
        CONSTRAINT recommendations_escalation_is_whole CHECK (
          (escalated_by_user_id IS NULL) = (escalated_at IS NULL)
        ),
        CONSTRAINT recommendations_resolution_is_known CHECK (
          resolution IN ('APPROVED', 'DECLINED', 'RETURNED')
        ),
        CONSTRAINT recommendations_resolution_is_whole CHECK (
          (resolution IS NULL) = (resolved_by_user_id IS NULL)
          AND (resolution IS NULL) = (resolved_at IS NULL)
        ),
        -- A decline or a return by an approver says why, in words.
        CONSTRAINT recommendations_decline_or_return_has_note CHECK (
          resolution IS NULL OR resolution = 'APPROVED'
          OR resolution_note IS NOT NULL
        ),
        CONSTRAINT recommendations_decline_has_reason CHECK (
          resolution IS DISTINCT FROM 'DECLINED'
          OR resolution_reason_code IS NOT NULL
        ),
        -- Maker-checker, by user id (ADR-002 R3): whoever made the
        -- recommendation neither escalates it nor decides it.
        CONSTRAINT recommendations_maker_does_not_escalate CHECK (
          escalated_by_user_id IS NULL
          OR escalated_by_user_id <> recommended_by_user_id
        ),
        CONSTRAINT recommendations_maker_does_not_decide CHECK (
          resolved_by_user_id IS NULL
          OR resolved_by_user_id <> recommended_by_user_id
        )
      )
    `);

    // What was recommended is permanent: it is what an approval books. Once
    // a recommendation is written, nothing in it may change, and it may not
    // be removed. The row is touched again only to record who escalated it
    // and how it ended, each of them once. The owner of the table can still
    // disable these triggers with a separate, deliberate statement.
    await queryRunner.query(`
      CREATE FUNCTION guard_recommendation() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP <> 'UPDATE' THEN
          RAISE EXCEPTION 'recommendations are permanent: % is not allowed', TG_OP
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF (
          NEW.id, NEW.tenant_id, NEW.application_id, NEW.sequence,
          NEW.decision_record_id, NEW.outcome, NEW.amount_centavos,
          NEW.tenor_months, NEW.counter_offer, NEW.is_override,
          NEW.reason_code, NEW.rationale, NEW.recommended_by_user_id,
          NEW.recommended_at
        ) IS DISTINCT FROM (
          OLD.id, OLD.tenant_id, OLD.application_id, OLD.sequence,
          OLD.decision_record_id, OLD.outcome, OLD.amount_centavos,
          OLD.tenor_months, OLD.counter_offer, OLD.is_override,
          OLD.reason_code, OLD.rationale, OLD.recommended_by_user_id,
          OLD.recommended_at
        ) THEN
          RAISE EXCEPTION 'recommendations are permanent: what was recommended cannot be changed'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.escalated_by_user_id IS NOT NULL AND (
          NEW.escalated_by_user_id, NEW.escalated_at
        ) IS DISTINCT FROM (
          OLD.escalated_by_user_id, OLD.escalated_at
        ) THEN
          RAISE EXCEPTION 'recommendations are permanent: an escalation is recorded once'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.resolution IS NOT NULL AND (
          NEW.escalated_by_user_id, NEW.escalated_at
        ) IS DISTINCT FROM (
          OLD.escalated_by_user_id, OLD.escalated_at
        ) THEN
          RAISE EXCEPTION 'recommendations are permanent: one that has ended cannot be escalated'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.resolution IS NOT NULL AND (
          NEW.resolution, NEW.resolved_by_user_id, NEW.resolved_at,
          NEW.resolution_reason_code, NEW.resolution_note
        ) IS DISTINCT FROM (
          OLD.resolution, OLD.resolved_by_user_id, OLD.resolved_at,
          OLD.resolution_reason_code, OLD.resolution_note
        ) THEN
          RAISE EXCEPTION 'recommendations are permanent: how one ended is recorded once'
            USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER recommendations_are_permanent
      BEFORE UPDATE OR DELETE ON recommendations
      FOR EACH ROW EXECUTE FUNCTION guard_recommendation()
    `);
    await queryRunner.query(`
      CREATE TRIGGER recommendations_cannot_be_emptied
      BEFORE TRUNCATE ON recommendations
      FOR EACH STATEMENT EXECUTE FUNCTION guard_recommendation()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE recommendations');
    await queryRunner.query('DROP FUNCTION guard_recommendation');
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_approved_terms_follow_status,
        DROP CONSTRAINT applications_approved_terms_are_valid,
        DROP CONSTRAINT applications_approved_terms_are_whole,
        DROP COLUMN approved_amount_centavos,
        DROP COLUMN approved_tenor_months,
        DROP COLUMN approved_monthly_rate_bp,
        DROP COLUMN approved_grade
    `);
    // Without the review, an application in review or approved by a person
    // is one that is referred and awaits a recommendation.
    await queryRunner.query(`
      UPDATE applications SET status = 'REFERRED'
      WHERE status IN ('RECOMMENDED', 'ESCALATED', 'APPROVED')
    `);
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN ('DRAFT', 'SUBMITTED', 'AUTO_APPROVED', 'REFERRED', 'DECLINED')
        )
    `);
  }
}
