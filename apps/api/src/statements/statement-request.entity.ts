import type { ProviderMode } from '@whitebank/contracts';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { centavosTransformer } from '../common/centavos';
import { DEFAULT_TENANT_ID } from '../common/tenant';
import type { AnalysisResult } from './statement-rules';

/**
 * A loan officer's request for a referred applicant's bank statements
 * (edition 2.0): who asked and when, when the borrower's app handed them
 * over, and what the analysis of them said.
 *
 * One for an application. Who asked never changes, a receipt is written
 * once, and an analysis that was made is never replaced: a database
 * trigger refuses anything else.
 */
@Entity('statement_requests')
export class StatementRequestEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ type: 'integer' })
  months!: number;

  @Column({ name: 'requested_by', type: 'uuid' })
  requestedById!: string;

  @Column({ name: 'requested_at', type: 'timestamptz' })
  requestedAt!: Date;

  @Column({ name: 'received_at', type: 'timestamptz', nullable: true })
  receivedAt!: Date | null;

  @Column({ name: 'analysis_result', type: 'text', nullable: true })
  analysisResult!: AnalysisResult | null;

  @Column({ name: 'months_covered', type: 'integer', nullable: true })
  monthsCovered!: number | null;

  /** The service's figure, stored as given (ADR-001 R5). */
  @Column({
    name: 'average_monthly_income_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  averageMonthlyIncomeCentavos!: number | null;

  /** What the applicant declared, as it was compared. */
  @Column({
    name: 'declared_monthly_income_centavos',
    type: 'bigint',
    nullable: true,
    transformer: centavosTransformer,
  })
  declaredMonthlyIncomeCentavos!: number | null;

  @Column({ name: 'tolerance_percent', type: 'integer', nullable: true })
  tolerancePercent!: number | null;

  @Column({ name: 'policy_version', type: 'text', nullable: true })
  policyVersion!: string | null;

  @Column({ name: 'account_reference', type: 'text', nullable: true })
  accountReference!: string | null;

  @Column({ name: 'analysis_provider', type: 'text', nullable: true })
  analysisProvider!: string | null;

  @Column({ name: 'analysis_mode', type: 'text', nullable: true })
  analysisMode!: ProviderMode | null;

  @Column({ name: 'analysed_at', type: 'timestamptz', nullable: true })
  analysedAt!: Date | null;
}
