import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';
import type { RatedGrade } from './application.types';

/** A loan product and the limits it allows. Seeded; there is one. */
@Entity('products')
export class ProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ type: 'text', unique: true })
  code!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({
    name: 'min_amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  minAmountCentavos!: number;

  @Column({
    name: 'max_amount_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  maxAmountCentavos!: number;

  @Column({ name: 'min_tenor_months', type: 'integer' })
  minTenorMonths!: number;

  @Column({ name: 'max_tenor_months', type: 'integer' })
  maxTenorMonths!: number;

  /** The largest amount a decision may approve without a person. */
  @Column({
    name: 'auto_approval_limit_centavos',
    type: 'bigint',
    transformer: centavosTransformer,
  })
  autoApprovalLimitCentavos!: number;

  /** Add-on interest a month for each grade, in basis points (ADR-001 R2). */
  @Column({ name: 'monthly_rate_bp_by_grade', type: 'jsonb' })
  monthlyRateBpByGrade!: Record<RatedGrade, number>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
