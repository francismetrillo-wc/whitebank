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
import type { ReviewReasonCode } from './review-reasons';
import type { RecommendationOutcome } from './review-rules';
import type { Resolution } from './review.types';

/**
 * What a loan officer recommended on a referral, and how it ended.
 *
 * The recommendation itself is written once. The row is touched again only
 * to record who escalated it and who decided it. Maker and checker then sit
 * in one row, and the database refuses a row in which the maker is also the
 * one who escalated or decided it (ADR-002 R3).
 */
@Entity('recommendations')
export class RecommendationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  /** 1 for an application's first recommendation, 2 after a return, and so on. */
  @Column({ type: 'integer' })
  sequence!: number;

  /** The decision this recommendation answers. */
  @Column({ name: 'decision_record_id', type: 'uuid' })
  decisionRecordId!: string;

  @Column({ type: 'text' })
  outcome!: RecommendationOutcome;

  @Column({
    name: 'amount_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  amountCentavos!: number | null;

  @Column({ name: 'tenor_months', type: 'integer', nullable: true })
  tenorMonths!: number | null;

  @Column({ name: 'counter_offer', type: 'boolean' })
  counterOffer!: boolean;

  @Column({ name: 'is_override', type: 'boolean' })
  isOverride!: boolean;

  @Column({ name: 'reason_code', type: 'text', nullable: true })
  reasonCode!: ReviewReasonCode | null;

  @Column({ type: 'text', nullable: true })
  rationale!: string | null;

  @Column({ name: 'recommended_by_user_id', type: 'uuid' })
  recommendedByUserId!: string;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'recommended_by_user_id' })
  recommendedBy!: UserEntity;

  @Column({ name: 'recommended_at', type: 'timestamptz' })
  recommendedAt!: Date;

  @Column({ name: 'escalated_by_user_id', type: 'uuid', nullable: true })
  escalatedByUserId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'escalated_by_user_id' })
  escalatedBy!: UserEntity | null;

  @Column({ name: 'escalated_at', type: 'timestamptz', nullable: true })
  escalatedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  resolution!: Resolution | null;

  @Column({ name: 'resolved_by_user_id', type: 'uuid', nullable: true })
  resolvedByUserId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'resolved_by_user_id' })
  resolvedBy!: UserEntity | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;

  @Column({ name: 'resolution_reason_code', type: 'text', nullable: true })
  resolutionReasonCode!: ReviewReasonCode | null;

  @Column({ name: 'resolution_note', type: 'text', nullable: true })
  resolutionNote!: string | null;
}
