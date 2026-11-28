import type { ProviderMode } from '@whitebank/contracts';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';

/**
 * Lending's copy of the loan account the core opened, with the core's own
 * reference for it and the totals the core calculated. Lending calculates
 * none of it (ADR-001 R5).
 *
 * Rows are only ever inserted. A database trigger refuses any UPDATE,
 * DELETE or TRUNCATE.
 */
@Entity('loan_accounts')
export class LoanAccountEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'booking_id', type: 'uuid' })
  bookingId!: string;

  /** The core's reference, for example LN-000123. */
  @Column({ name: 'account_reference', type: 'text' })
  accountReference!: string;

  /** The adapter that opened it, for example "simulated-core-banking". */
  @Column({ type: 'text' })
  provider!: string;

  @Column({ type: 'text' })
  mode!: ProviderMode;

  @Column({
    name: 'principal_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  principalCentavos!: number;

  @Column({ name: 'tenor_months', type: 'integer' })
  tenorMonths!: number;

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

  /** The day the core opened the account, as an ISO date. */
  @Column({ name: 'opened_on', type: 'date' })
  openedOn!: string;

  /** When lending recorded the loan. */
  @Column({ name: 'booked_at', type: 'timestamptz' })
  bookedAt!: Date;
}
