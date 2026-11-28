import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { StaffRole } from '../auth/staff';
import { DEFAULT_TENANT_ID } from '../common/tenant';
import type { CaseAction, FieldChange } from './case-history.types';

/**
 * One thing that happened to an application: who did what, and when.
 *
 * Rows are only ever inserted. A database trigger refuses any UPDATE or
 * DELETE, so this class has no method that changes an entry and nothing
 * else could change one either.
 */
@Entity('case_history')
export class CaseHistoryEntryEntity {
  /**
   * Issued by the database in the order entries are made, which is also the
   * order they are shown in. PostgreSQL returns bigint as text, so it is
   * text here; the service turns it into the sequence number it returns.
   */
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
  })
  id!: string;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ type: 'text' })
  action!: CaseAction;

  /** Null when the system acted. */
  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId!: string | null;

  /** Copied in at the time: a history says who someone was when they acted. */
  @Column({ name: 'actor_name', type: 'text' })
  actorName!: string;

  @Column({ name: 'actor_role', type: 'text', nullable: true })
  actorRole!: StaffRole | null;

  @Column({ name: 'from_status', type: 'text', nullable: true })
  fromStatus!: string | null;

  @Column({ name: 'to_status', type: 'text' })
  toStatus!: string;

  @Column({ type: 'text' })
  summary!: string;

  /** For an edit: each changed value with what it was and what it became. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  changes!: FieldChange[];

  /** True when the entry rests on what a simulated service returned. */
  @Column({ type: 'boolean', default: false })
  simulated!: boolean;

  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt!: Date;
}
