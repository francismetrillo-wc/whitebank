import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The borrower's deposit account on a booking, on its release and on the
 * simulated disbursement service's own record of that release, in edition
 * 2.0 (ADR-005 R2). The words are kept apart: the loan account is the one
 * the core opens; the receiving account is the borrower's own, where the
 * funds go.
 *
 * Additive: each column is null for every row of an edition 1.0 system,
 * which never writes it.
 */
export class AddReceivingAccounts1796428800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE bookings ADD COLUMN receiving_account_reference text
    `);
    // A booking's receiving account is part of what every attempt sends,
    // as its terms are: changed, the funds would go elsewhere. The guard
    // refuses a change to it, as it does to the terms.
    await queryRunner.query(guardBooking(true));

    // Rows of these two tables are only ever inserted, and a trigger
    // refuses anything else. Adding a column changes no row.
    await queryRunner.query(`
      ALTER TABLE disbursements ADD COLUMN receiving_account_reference text
    `);
    await queryRunner.query(`
      ALTER TABLE simulated_disbursements
      ADD COLUMN receiving_account_reference text
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE simulated_disbursements
      DROP COLUMN receiving_account_reference
    `);
    await queryRunner.query(`
      ALTER TABLE disbursements DROP COLUMN receiving_account_reference
    `);
    await queryRunner.query(guardBooking(false));
    await queryRunner.query(`
      ALTER TABLE bookings DROP COLUMN receiving_account_reference
    `);
  }
}

/**
 * The guard of the bookings table, as 1796169600000-CreateBookings wrote
 * it, with one more refusal, or without it: a booking's receiving account
 * cannot change.
 */
function guardBooking(withReceivingAccount: boolean): string {
  const receivingAccount = withReceivingAccount
    ? `
      IF NEW.receiving_account_reference
         IS DISTINCT FROM OLD.receiving_account_reference THEN
        RAISE EXCEPTION 'bookings are permanent: the receiving account of a booking cannot be changed'
          USING ERRCODE = 'restrict_violation';
      END IF;`
    : '';
  return `
    CREATE OR REPLACE FUNCTION guard_booking() RETURNS trigger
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
      END IF;${receivingAccount}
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
  `;
}
