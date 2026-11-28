import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDecisionRecords1795996800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // What the decision needs from the product: the largest amount that may be
    // approved without a person, and the monthly add-on rate for each grade,
    // in basis points (ADR-001 R2).
    await queryRunner.query(`
      ALTER TABLE products
        ADD COLUMN auto_approval_limit_centavos bigint,
        ADD COLUMN monthly_rate_bp_by_grade jsonb
    `);
    await queryRunner.query(`
      UPDATE products
      SET auto_approval_limit_centavos = 30000000,
          monthly_rate_bp_by_grade = '{"A": 120, "B": 140, "C": 160}'
      WHERE code = 'PL'
    `);
    await queryRunner.query(`
      ALTER TABLE products
        ALTER COLUMN auto_approval_limit_centavos SET NOT NULL,
        ALTER COLUMN monthly_rate_bp_by_grade SET NOT NULL,
        ADD CONSTRAINT products_auto_approval_limit_is_positive CHECK (
          auto_approval_limit_centavos > 0
        )
    `);

    // The outcomes of a decision join the statuses an application can have.
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN ('DRAFT', 'SUBMITTED', 'AUTO_APPROVED', 'REFERRED', 'DECLINED')
        )
    `);

    // A history entry that rests on a simulated service says so.
    await queryRunner.query(`
      ALTER TABLE case_history
        ADD COLUMN simulated boolean NOT NULL DEFAULT false
    `);

    // One row per decision. `inputs` is everything the policy was given and
    // `result` everything it returned, so the decision can be replayed
    // (ADR-003 R4). The outcome, score and grade are repeated as columns so
    // that they can be queried and constrained.
    await queryRunner.query(`
      CREATE TABLE decision_records (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        sequence integer NOT NULL,
        policy_version text NOT NULL,
        outcome text NOT NULL,
        score integer,
        grade text,
        complete boolean NOT NULL,
        simulated boolean NOT NULL,
        inputs jsonb NOT NULL,
        result jsonb NOT NULL,
        decided_at timestamptz NOT NULL,
        -- Two decisions can never claim the same place for one application.
        CONSTRAINT decision_records_one_per_number UNIQUE (application_id, sequence),
        CONSTRAINT decision_records_sequence_is_positive CHECK (sequence > 0),
        CONSTRAINT decision_records_outcome_is_known CHECK (
          outcome IN ('APPROVE', 'REFER', 'DECLINE')
        ),
        CONSTRAINT decision_records_grade_is_known CHECK (
          grade IN ('A', 'B', 'C', 'D', 'E')
        ),
        CONSTRAINT decision_records_score_has_grade CHECK (
          (score IS NULL) = (grade IS NULL)
        ),
        -- Missing data can never approve (ADR-003 R7): an approval was made
        -- with every service answering, and has a score.
        CONSTRAINT decision_records_approval_is_complete_and_scored CHECK (
          outcome <> 'APPROVE' OR (complete AND score IS NOT NULL)
        )
      )
    `);

    // Records are permanent, like the case history: written once, never
    // changed, removed or emptied. The owner of the table can still disable
    // these triggers with a separate, deliberate statement.
    await queryRunner.query(`
      CREATE FUNCTION refuse_decision_record_change() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'decision_records is append-only: % is not allowed', TG_OP
          USING ERRCODE = 'restrict_violation';
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER decision_records_is_append_only
      BEFORE UPDATE OR DELETE ON decision_records
      FOR EACH ROW EXECUTE FUNCTION refuse_decision_record_change()
    `);
    await queryRunner.query(`
      CREATE TRIGGER decision_records_cannot_be_emptied
      BEFORE TRUNCATE ON decision_records
      FOR EACH STATEMENT EXECUTE FUNCTION refuse_decision_record_change()
    `);

    // How each simulated service will answer its next call. A failure is
    // armed for one call: the simulator reads this and sets it back to OK in
    // one statement.
    await queryRunner.query(`
      CREATE TABLE simulator_settings (
        service text PRIMARY KEY,
        tenant_id text NOT NULL DEFAULT 'whitebank',
        next_call text NOT NULL DEFAULT 'OK',
        updated_at timestamptz NOT NULL DEFAULT now(),
        updated_by_user_id uuid REFERENCES users (id),
        CONSTRAINT simulator_settings_service_is_known CHECK (
          service IN ('CREDIT_BUREAU', 'SCREENING')
        ),
        CONSTRAINT simulator_settings_next_call_is_known CHECK (
          next_call IN ('OK', 'OUTAGE', 'TIMEOUT')
        )
      )
    `);
    await queryRunner.query(`
      INSERT INTO simulator_settings (service)
      VALUES ('CREDIT_BUREAU'), ('SCREENING')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE simulator_settings');
    await queryRunner.query('DROP TABLE decision_records');
    await queryRunner.query('DROP FUNCTION refuse_decision_record_change');
    await queryRunner.query('ALTER TABLE case_history DROP COLUMN simulated');
    // Without decisions, a decided application is one that is submitted and
    // not yet decided.
    await queryRunner.query(`
      UPDATE applications SET status = 'SUBMITTED'
      WHERE status IN ('AUTO_APPROVED', 'REFERRED', 'DECLINED')
    `);
    await queryRunner.query(`
      ALTER TABLE applications
        DROP CONSTRAINT applications_status_is_known,
        ADD CONSTRAINT applications_status_is_known CHECK (
          status IN ('DRAFT', 'SUBMITTED')
        )
    `);
    await queryRunner.query(`
      ALTER TABLE products
        DROP CONSTRAINT products_auto_approval_limit_is_positive,
        DROP COLUMN auto_approval_limit_centavos,
        DROP COLUMN monthly_rate_bp_by_grade
    `);
  }
}
