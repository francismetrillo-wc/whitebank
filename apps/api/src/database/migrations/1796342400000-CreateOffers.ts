import type { MigrationInterface, QueryRunner } from 'typeorm';

/** How an adapter talks to its provider (packages/contracts, ProviderMode). */
const PROVIDER_MODES = `'simulated', 'sandbox', 'live'`;

/**
 * The offer made to the borrower for an approved application, in edition
 * 2.0 (ADR-005 R2): the approved terms, what the loan costs as the core
 * quoted it, the account the funds go to, the agreement sent for signature,
 * and, once the borrower has accepted and signed, when, under which
 * signature, and the pre-booking checklist as it then stood.
 *
 * Additive: a system running as edition 1.0 has the table and never writes
 * it.
 */
export class CreateOffers1796342400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE offers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id text NOT NULL DEFAULT 'whitebank',
        application_id uuid NOT NULL REFERENCES applications (id),
        -- The key the agreement is prepared under, the same on every
        -- attempt, so that preparing again makes no second envelope.
        idempotency_key text NOT NULL,
        -- The approved terms, copied. Money in centavos, the rate in basis
        -- points a month (ADR-001 R1, R2).
        amount_centavos bigint NOT NULL,
        tenor_months integer NOT NULL,
        monthly_rate_bp integer NOT NULL,
        -- What the loan costs, as the core quoted it. Lending calculates
        -- none of it (ADR-001 R5).
        interest_centavos bigint NOT NULL,
        total_repayable_centavos bigint NOT NULL,
        instalments integer NOT NULL,
        regular_instalment_centavos bigint NOT NULL,
        last_instalment_centavos bigint NOT NULL,
        quote_provider text NOT NULL,
        quote_mode text NOT NULL,
        -- The borrower's deposit account, as the customer profile service
        -- gave it.
        receiving_account_reference text NOT NULL,
        account_provider text NOT NULL,
        account_mode text NOT NULL,
        -- The agreement at the e-signature service, and who is to sign.
        envelope_reference text NOT NULL,
        signer_reference text NOT NULL,
        signer_name text NOT NULL,
        signature_provider text NOT NULL,
        signature_mode text NOT NULL,
        prepared_at timestamptz NOT NULL,
        -- Written once, together, when the borrower has accepted and the
        -- e-signature service has confirmed the signature.
        accepted_at timestamptz,
        signed_at timestamptz,
        signature_reference text,
        checklist jsonb,
        CONSTRAINT offers_one_per_application UNIQUE (application_id),
        CONSTRAINT offers_key_is_unique UNIQUE (idempotency_key),
        CONSTRAINT offers_envelope_is_unique UNIQUE (envelope_reference),
        CONSTRAINT offers_terms_are_valid CHECK (
          amount_centavos > 0 AND tenor_months > 0 AND monthly_rate_bp >= 0
        ),
        -- A cost that adds up: the same checks lending makes on the quote.
        CONSTRAINT offers_cost_adds_up CHECK (
          interest_centavos >= 0
          AND total_repayable_centavos = amount_centavos + interest_centavos
          AND instalments = tenor_months
          AND regular_instalment_centavos > 0
          AND last_instalment_centavos > 0
          AND regular_instalment_centavos * (instalments - 1)
              + last_instalment_centavos = total_repayable_centavos
        ),
        CONSTRAINT offers_modes_are_known CHECK (
          quote_mode IN (${PROVIDER_MODES})
          AND account_mode IN (${PROVIDER_MODES})
          AND signature_mode IN (${PROVIDER_MODES})
        ),
        -- 1 to 100 printable ASCII characters, as every reference from
        -- outside lending.
        CONSTRAINT offers_references_are_well_formed CHECK (
          receiving_account_reference ~ '^[\\x20-\\x7E]{1,100}$'
          AND envelope_reference ~ '^[\\x20-\\x7E]{1,100}$'
          AND signer_reference ~ '^[\\x20-\\x7E]{1,100}$'
          AND (signature_reference IS NULL
               OR signature_reference ~ '^[\\x20-\\x7E]{1,100}$')
        ),
        -- Accepted, signed, under a signature, with the checklist as it
        -- stood: all four, or none.
        CONSTRAINT offers_acceptance_is_whole CHECK (
          num_nulls(accepted_at, signed_at, signature_reference, checklist)
            IN (0, 4)
        )
      )
    `);

    // An offer is what the borrower was shown and signed. Nothing of it
    // changes; its acceptance is written once; it is never removed. The
    // owner of the table can still disable these triggers with a separate,
    // deliberate statement.
    await queryRunner.query(`
      CREATE FUNCTION guard_offer() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP <> 'UPDATE' THEN
          RAISE EXCEPTION 'offers are permanent: % is not allowed', TG_OP
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF (
          NEW.id, NEW.tenant_id, NEW.application_id, NEW.idempotency_key,
          NEW.amount_centavos, NEW.tenor_months, NEW.monthly_rate_bp,
          NEW.interest_centavos, NEW.total_repayable_centavos,
          NEW.instalments, NEW.regular_instalment_centavos,
          NEW.last_instalment_centavos, NEW.quote_provider, NEW.quote_mode,
          NEW.receiving_account_reference, NEW.account_provider,
          NEW.account_mode, NEW.envelope_reference, NEW.signer_reference,
          NEW.signer_name, NEW.signature_provider, NEW.signature_mode,
          NEW.prepared_at
        ) IS DISTINCT FROM (
          OLD.id, OLD.tenant_id, OLD.application_id, OLD.idempotency_key,
          OLD.amount_centavos, OLD.tenor_months, OLD.monthly_rate_bp,
          OLD.interest_centavos, OLD.total_repayable_centavos,
          OLD.instalments, OLD.regular_instalment_centavos,
          OLD.last_instalment_centavos, OLD.quote_provider, OLD.quote_mode,
          OLD.receiving_account_reference, OLD.account_provider,
          OLD.account_mode, OLD.envelope_reference, OLD.signer_reference,
          OLD.signer_name, OLD.signature_provider, OLD.signature_mode,
          OLD.prepared_at
        ) THEN
          RAISE EXCEPTION 'offers are permanent: the terms, the cost, the receiving account and the agreement of an offer cannot be changed'
            USING ERRCODE = 'restrict_violation';
        END IF;
        IF OLD.accepted_at IS NOT NULL AND (
          NEW.accepted_at, NEW.signed_at, NEW.signature_reference,
          NEW.checklist
        ) IS DISTINCT FROM (
          OLD.accepted_at, OLD.signed_at, OLD.signature_reference,
          OLD.checklist
        ) THEN
          RAISE EXCEPTION 'offers are permanent: an acceptance is recorded once'
            USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER offers_are_permanent
      BEFORE UPDATE OR DELETE ON offers
      FOR EACH ROW EXECUTE FUNCTION guard_offer()
    `);
    await queryRunner.query(`
      CREATE TRIGGER offers_cannot_be_emptied
      BEFORE TRUNCATE ON offers
      FOR EACH STATEMENT EXECUTE FUNCTION guard_offer()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // An offer is a record of what a borrower was shown and signed. Undoing
    // the table would discard it, so that is refused while one exists.
    const rows = (await queryRunner.query(
      'SELECT count(*)::int AS made FROM offers',
    )) as { made: number }[];
    const made = rows[0]?.made ?? 0;
    if (made > 0) {
      throw new Error(
        `Cannot undo CreateOffers: ${made} offer(s) exist. Remove the edition 2.0 data first.`,
      );
    }
    await queryRunner.query('DROP TABLE offers');
    await queryRunner.query('DROP FUNCTION guard_offer()');
  }
}
