import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsersAndSessions1795824000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        username text NOT NULL UNIQUE,
        full_name text NOT NULL,
        role text NOT NULL,
        authority_limit_centavos bigint,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT users_role_is_known CHECK (
          role IN ('LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR')
        ),
        CONSTRAINT users_authority_limit_not_negative CHECK (
          authority_limit_centavos >= 0
        ),
        -- An authority limit belongs to approvers, and every approver has one.
        CONSTRAINT users_authority_limit_only_for_approvers CHECK (
          (role = 'APPROVER') = (authority_limit_centavos IS NOT NULL)
        )
      )
    `);

    await queryRunner.query(`
      CREATE TABLE sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        token_hash text NOT NULL UNIQUE,
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE sessions');
    await queryRunner.query('DROP TABLE users');
  }
}
