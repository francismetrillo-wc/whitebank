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
import { ApplicantEntity } from './applicant.entity';
import type { ApplicationStatus, Channel } from './application.types';
import { ProductEntity } from './product.entity';

/**
 * A loan application. The amount, tenor, income and obligations are null
 * until entered: a draft may be partial. Database constraints back the two
 * rules that matter most: nothing leaves draft incomplete, and a submitted
 * application always says who submitted it and when.
 */
@Entity('applications')
export class ApplicationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  /** For example APP-000001. What staff call the application. */
  @Column({ type: 'text', unique: true })
  reference!: string;

  @Column({ name: 'applicant_id', type: 'uuid' })
  applicantId!: string;

  @ManyToOne(() => ApplicantEntity)
  @JoinColumn({ name: 'applicant_id' })
  applicant!: ApplicantEntity;

  @Column({ name: 'product_id', type: 'uuid' })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: 'product_id' })
  product!: ProductEntity;

  @Column({ type: 'text' })
  status!: ApplicationStatus;

  /** How it reached lending. Set when it is created, never changed. */
  @Column({ type: 'text', default: 'STAFF_ASSISTED' })
  channel!: Channel;

  /** The safe-retry key of an application the app sent. Null for staff's. */
  @Column({ name: 'channel_idempotency_key', type: 'text', nullable: true })
  channelIdempotencyKey!: string | null;

  @Column({
    name: 'requested_amount_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  requestedAmountCentavos!: number | null;

  @Column({ name: 'requested_tenor_months', type: 'integer', nullable: true })
  requestedTenorMonths!: number | null;

  /** What the officer declared for this application, not what is on file. */
  @Column({
    name: 'declared_monthly_income_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  declaredMonthlyIncomeCentavos!: number | null;

  /** Zero is an answer ("none"). Null means not yet entered. */
  @Column({
    name: 'monthly_obligations_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  monthlyObligationsCentavos!: number | null;

  @Column({ name: 'consent_credit_bureau', type: 'boolean', default: false })
  consentCreditBureau!: boolean;

  @Column({ name: 'consent_data_processing', type: 'boolean', default: false })
  consentDataProcessing!: boolean;

  @Column({ name: 'consent_terms', type: 'boolean', default: false })
  consentTerms!: boolean;

  /** The terms consented to, recorded when the application is submitted. */
  @Column({ name: 'terms_version', type: 'text', nullable: true })
  termsVersion!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'created_by_user_id' })
  createdBy!: UserEntity;

  // Times are set by the service from the API's clock, not by the database,
  // so a test can fix them.
  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @Column({ name: 'submitted_by_user_id', type: 'uuid', nullable: true })
  submittedByUserId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'submitted_by_user_id' })
  submittedBy!: UserEntity | null;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt!: Date | null;

  // What the application was approved at: all four set from approval on,
  // by the policy or by an approver, and all empty before. A database
  // constraint ties them to the status. Booking reads these and nothing
  // else.
  @Column({
    name: 'approved_amount_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  approvedAmountCentavos!: number | null;

  @Column({ name: 'approved_tenor_months', type: 'integer', nullable: true })
  approvedTenorMonths!: number | null;

  /** Basis points a month (ADR-001 R2). */
  @Column({ name: 'approved_monthly_rate_bp', type: 'integer', nullable: true })
  approvedMonthlyRateBp!: number | null;

  @Column({ name: 'approved_grade', type: 'text', nullable: true })
  approvedGrade!: string | null;
}
