import type { ProviderMode } from '@whitebank/contracts';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';
import type { StoredChecklist } from './offer-rules';

/**
 * The offer made to the borrower for an approved application (edition
 * 2.0): what was approved, what it costs as the core quoted it, where the
 * funds go, and the agreement sent for signature. Once the borrower has
 * accepted and signed, it also holds when, under which signature, and the
 * pre-booking checklist as it then stood.
 *
 * Nothing but the acceptance is ever written after the insert, and that
 * once: a database trigger refuses anything else.
 */
@Entity('offers')
export class OfferEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  /** The key the agreement is prepared under, the same on every attempt. */
  @Column({ name: 'idempotency_key', type: 'text' })
  idempotencyKey!: string;

  @Column({
    name: 'amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  amountCentavos!: number;

  @Column({ name: 'tenor_months', type: 'integer' })
  tenorMonths!: number;

  /** Basis points a month (ADR-001 R2). */
  @Column({ name: 'monthly_rate_bp', type: 'integer' })
  monthlyRateBp!: number;

  @Column({
    name: 'interest_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  interestCentavos!: number;

  @Column({
    name: 'total_repayable_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  totalRepayableCentavos!: number;

  @Column({ type: 'integer' })
  instalments!: number;

  @Column({
    name: 'regular_instalment_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  regularInstalmentCentavos!: number;

  @Column({
    name: 'last_instalment_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  lastInstalmentCentavos!: number;

  @Column({ name: 'quote_provider', type: 'text' })
  quoteProvider!: string;

  @Column({ name: 'quote_mode', type: 'text' })
  quoteMode!: ProviderMode;

  @Column({ name: 'receiving_account_reference', type: 'text' })
  receivingAccountReference!: string;

  @Column({ name: 'account_provider', type: 'text' })
  accountProvider!: string;

  @Column({ name: 'account_mode', type: 'text' })
  accountMode!: ProviderMode;

  @Column({ name: 'envelope_reference', type: 'text' })
  envelopeReference!: string;

  /** The core's reference for the customer who is to sign. */
  @Column({ name: 'signer_reference', type: 'text' })
  signerReference!: string;

  @Column({ name: 'signer_name', type: 'text' })
  signerName!: string;

  @Column({ name: 'signature_provider', type: 'text' })
  signatureProvider!: string;

  @Column({ name: 'signature_mode', type: 'text' })
  signatureMode!: ProviderMode;

  @Column({ name: 'prepared_at', type: 'timestamptz' })
  preparedAt!: Date;

  @Column({ name: 'accepted_at', type: 'timestamptz', nullable: true })
  acceptedAt!: Date | null;

  /** When the e-signature service says the agreement was signed. */
  @Column({ name: 'signed_at', type: 'timestamptz', nullable: true })
  signedAt!: Date | null;

  @Column({ name: 'signature_reference', type: 'text', nullable: true })
  signatureReference!: string | null;

  /** The pre-booking checklist as it stood when the borrower signed. */
  @Column({ type: 'jsonb', nullable: true })
  checklist!: StoredChecklist | null;
}
