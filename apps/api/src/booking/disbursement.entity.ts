import type { ProviderMode } from '@whitebank/contracts';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';

/**
 * Lending's copy of the one release of a loan's funds, as the disbursement
 * service returned it. One for an application, and its key is unique
 * (ADR-004 R6). Rows are only ever inserted; a database trigger refuses any
 * UPDATE, DELETE or TRUNCATE.
 */
@Entity('disbursements')
export class DisbursementEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'loan_account_id', type: 'uuid' })
  loanAccountId!: string;

  /** The booking's key, under which the service released the funds. */
  @Column({ name: 'idempotency_key', type: 'uuid' })
  idempotencyKey!: string;

  /** The service's reference, for example DSB-000123. */
  @Column({ name: 'disbursement_reference', type: 'text' })
  disbursementReference!: string;

  /** The adapter that released it, for example "simulated-disbursement". */
  @Column({ type: 'text' })
  provider!: string;

  @Column({ type: 'text' })
  mode!: ProviderMode;

  @Column({
    name: 'amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  amountCentavos!: number;

  /**
   * Edition 2.0: the borrower's deposit account the funds were released
   * to, as the service said. Null in edition 1.0.
   */
  @Column({ name: 'receiving_account_reference', type: 'text', nullable: true })
  receivingAccountReference!: string | null;

  /** When the service released the funds, as it said. */
  @Column({ name: 'released_at', type: 'timestamptz' })
  releasedAt!: Date;
}
