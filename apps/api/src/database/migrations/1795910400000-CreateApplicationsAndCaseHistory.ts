import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateApplicationsAndCaseHistory1795910400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE products (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        code text NOT NULL UNIQUE,
        name text NOT NULL,
        min_amount_centavos bigint NOT NULL,
        max_amount_centavos bigint NOT NULL,
        min_tenor_months integer NOT NULL,
        max_tenor_months integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT products_amount_range_is_valid CHECK (
          min_amount_centavos > 0 AND max_amount_centavos >= min_amount_centavos
        ),
        CONSTRAINT products_tenor_range_is_valid CHECK (
          min_tenor_months > 0 AND max_tenor_months >= min_tenor_months
        )
      )
    `);

    await queryRunner.query(`
      CREATE TABLE applicants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        reference text NOT NULL UNIQUE,
        full_name text NOT NULL,
        date_of_birth date NOT NULL,
        employer_name text NOT NULL,
        employed_since date NOT NULL,
        monthly_income_centavos bigint NOT NULL,
        monthly_obligations_centavos bigint NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT applicants_income_is_positive CHECK (
          monthly_income_centavos > 0
        ),
        CONSTRAINT applicants_obligations_not_negative CHECK (
          monthly_obligations_centavos >= 0
        )
      )
    `);

    // Application references (APP-000001) are issued from this. A rolled-back
    // creation leaves a gap: a reference identifies, it does not count.
    await queryRunner.query(`CREATE SEQUENCE application_reference_seq`);

    await queryRunner.query(`
      CREATE TABLE applications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        reference text NOT NULL UNIQUE,
        applicant_id uuid NOT NULL REFERENCES applicants (id),
        product_id uuid NOT NULL REFERENCES products (id),
        status text NOT NULL,
        requested_amount_centavos bigint,
        requested_tenor_months integer,
        declared_monthly_income_centavos bigint,
        monthly_obligations_centavos bigint,
        consent_credit_bureau boolean NOT NULL DEFAULT false,
        consent_data_processing boolean NOT NULL DEFAULT false,
        consent_terms boolean NOT NULL DEFAULT false,
        terms_version text,
        created_by_user_id uuid NOT NULL REFERENCES users (id),
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        submitted_by_user_id uuid REFERENCES users (id),
        submitted_at timestamptz,
        -- Each later change that adds a status extends this list.
        CONSTRAINT applications_status_is_known CHECK (
          status IN ('DRAFT', 'SUBMITTED')
        ),
        CONSTRAINT applications_amount_is_positive CHECK (
          requested_amount_centavos > 0
        ),
        CONSTRAINT applications_tenor_is_positive CHECK (
          requested_tenor_months > 0
        ),
        CONSTRAINT applications_income_is_positive CHECK (
          declared_monthly_income_centavos > 0
        ),
        CONSTRAINT applications_obligations_not_negative CHECK (
          monthly_obligations_centavos >= 0
        ),
        -- A draft has no submitter, time or terms version. Anything past a
        -- draft has all three.
        CONSTRAINT applications_submission_is_recorded CHECK (
          (status = 'DRAFT') = (submitted_at IS NULL)
          AND (submitted_at IS NULL) = (submitted_by_user_id IS NULL)
          AND (submitted_at IS NULL) = (terms_version IS NULL)
        ),
        -- Nothing leaves draft without everything submission requires.
        CONSTRAINT applications_complete_once_submitted CHECK (
          status = 'DRAFT'
          OR (
            requested_amount_centavos IS NOT NULL
            AND requested_tenor_months IS NOT NULL
            AND declared_monthly_income_centavos IS NOT NULL
            AND monthly_obligations_centavos IS NOT NULL
            AND consent_credit_bureau
            AND consent_data_processing
            AND consent_terms
          )
        )
      )
    `);

    // The key is a generated sequence number. It is also the display order,
    // because several entries can share a timestamp.
    await queryRunner.query(`
      CREATE TABLE case_history (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        action text NOT NULL,
        actor_user_id uuid REFERENCES users (id),
        actor_name text NOT NULL,
        actor_role text,
        from_status text,
        to_status text NOT NULL,
        summary text NOT NULL,
        changes jsonb NOT NULL DEFAULT '[]',
        occurred_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX case_history_application_idx ON case_history (application_id, id)`,
    );

    // The history is permanent: an entry is written once and then never
    // changed or removed by any statement, from any source. The table cannot
    // be emptied by a TRUNCATE either.
    //
    // What this does not stop: the owner of the table can disable or drop
    // these triggers first. That takes a deliberate, separate statement
    // (the tests use it to start from an empty table). Keeping the owner out
    // is a matter of database permissions, not of this schema.
    await queryRunner.query(`
      CREATE FUNCTION refuse_case_history_change() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'case_history is append-only: % is not allowed', TG_OP
          USING ERRCODE = 'restrict_violation';
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER case_history_is_append_only
      BEFORE UPDATE OR DELETE ON case_history
      FOR EACH ROW EXECUTE FUNCTION refuse_case_history_change()
    `);
    await queryRunner.query(`
      CREATE TRIGGER case_history_cannot_be_emptied
      BEFORE TRUNCATE ON case_history
      FOR EACH STATEMENT EXECUTE FUNCTION refuse_case_history_change()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE case_history');
    await queryRunner.query('DROP FUNCTION refuse_case_history_change');
    await queryRunner.query('DROP TABLE applications');
    await queryRunner.query('DROP SEQUENCE application_reference_seq');
    await queryRunner.query('DROP TABLE applicants');
    await queryRunner.query('DROP TABLE products');
  }
}
