import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { DEFAULT_TENANT_ID } from '../common/tenant';
import type {
  DecisionInputs,
  DecisionResult,
  Grade,
  Outcome,
} from './policy/policy.types';

/**
 * One decision, exactly as it was made: what the policy was given, which
 * version of it ran, and everything it returned (ADR-003 R4).
 *
 * Rows are only ever inserted. Database triggers refuse UPDATE, DELETE and
 * TRUNCATE, so this class has no method that changes a record.
 */
@Entity('decision_records')
export class DecisionRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  /** 1 for an application's first decision, 2 for the next, and so on. */
  @Column({ type: 'integer' })
  sequence!: number;

  @Column({ name: 'policy_version', type: 'text' })
  policyVersion!: string;

  @Column({ type: 'text' })
  outcome!: Outcome;

  @Column({ type: 'integer', nullable: true })
  score!: number | null;

  @Column({ type: 'text', nullable: true })
  grade!: Grade | null;

  /** False when a service did not answer. Only such a referral can be decided again. */
  @Column({ type: 'boolean' })
  complete!: boolean;

  /** True when a simulated service was asked. In this release, always. */
  @Column({ type: 'boolean' })
  simulated!: boolean;

  /** Everything the policy was given. Replaying the record uses this and nothing else. */
  @Column({ type: 'jsonb' })
  inputs!: DecisionInputs;

  /** Everything the policy returned. */
  @Column({ type: 'jsonb' })
  result!: DecisionResult;

  @Column({ name: 'decided_at', type: 'timestamptz' })
  decidedAt!: Date;
}
