import type { ProviderMode } from '@whitebank/contracts';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserEntity } from '../auth/user.entity';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';
import type { FailedService, FailureKind } from './booking-rules';

/**
 * A booking: what is to be booked, who prepared it, who checked it, and how
 * its attempts went. One for an application.
 *
 * Its idempotency key, its terms and its maker are written once and never
 * change: every attempt sends the same request (ADR-004 R1, R2). The row is
 * touched again only to record the check, once, and the result of each
 * attempt. A database trigger refuses anything else, and a constraint
 * refuses a row whose checker is its maker (ADR-002 R3).
 */
@Entity('bookings')
export class BookingEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  /** Sent with every call to core banking and to the disbursement service. */
  @Column({ name: 'idempotency_key', type: 'uuid' })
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

  /**
   * Edition 2.0: the borrower's deposit account the funds go to, copied
   * from the offer the borrower signed. Null in edition 1.0. Like the
   * terms, it never changes.
   */
  @Column({ name: 'receiving_account_reference', type: 'text', nullable: true })
  receivingAccountReference!: string | null;

  @Column({ name: 'made_by_user_id', type: 'uuid' })
  madeByUserId!: string;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'made_by_user_id' })
  madeBy!: UserEntity;

  @Column({ name: 'made_at', type: 'timestamptz' })
  madeAt!: Date;

  @Column({ name: 'checked_by_user_id', type: 'uuid', nullable: true })
  checkedByUserId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'checked_by_user_id' })
  checkedBy!: UserEntity | null;

  @Column({ name: 'checked_at', type: 'timestamptz', nullable: true })
  checkedAt!: Date | null;

  /** How many checks and retries have had their result stored. */
  @Column({ type: 'integer', default: 0 })
  attempts!: number;

  // The latest failure: all four, or none. Kept when a later attempt
  // succeeds; replaced by a later failure; never cleared.
  @Column({ name: 'last_failure_service', type: 'text', nullable: true })
  lastFailureService!: FailedService | null;

  @Column({ name: 'last_failure_kind', type: 'text', nullable: true })
  lastFailureKind!: FailureKind | null;

  /** The mode of the service that failed: "simulated" in this release. */
  @Column({ name: 'last_failure_mode', type: 'text', nullable: true })
  lastFailureMode!: ProviderMode | null;

  @Column({ name: 'last_failed_at', type: 'timestamptz', nullable: true })
  lastFailedAt!: Date | null;
}
