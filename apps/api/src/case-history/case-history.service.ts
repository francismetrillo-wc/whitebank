import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '../auth/staff';
import { CaseHistoryEntryEntity } from './case-history-entry.entity';
import type {
  CaseAction,
  FieldChange,
  HistoryEntryView,
} from './case-history.types';

/** The system acting by itself, for example when a policy decides. */
export const SYSTEM_ACTOR = { system: true } as const;

/** What a caller says about the thing that just happened. */
export interface HistoryRecord {
  applicationId: string;
  action: CaseAction;
  /** The signed-in user who acted, or the system. */
  actor: AuthenticatedUser | typeof SYSTEM_ACTOR;
  fromStatus: string | null;
  toStatus: string;
  summary: string;
  changes?: FieldChange[];
  /** True when the entry rests on a simulated service. */
  simulated?: boolean;
  occurredAt: Date;
}

/**
 * The only code that writes to the case history.
 *
 * Both methods take the entity manager of the caller's transaction as their
 * first argument. An entry therefore cannot be written outside a
 * transaction, and it commits or rolls back with the change it describes:
 * a change without its entry, or an entry without its change, cannot exist.
 */
@Injectable()
export class CaseHistoryService {
  async record(manager: EntityManager, entry: HistoryRecord): Promise<void> {
    // No person stands behind an entry made by the system: no id, no role.
    const person = 'system' in entry.actor ? null : entry.actor;
    await manager.insert(CaseHistoryEntryEntity, {
      applicationId: entry.applicationId,
      action: entry.action,
      actorUserId: person?.id ?? null,
      actorName: person?.fullName ?? 'System',
      actorRole: person?.role ?? null,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      summary: entry.summary,
      changes: entry.changes ?? [],
      simulated: entry.simulated ?? false,
      occurredAt: entry.occurredAt,
    });
  }

  /** An application's history, oldest first. */
  async listFor(
    manager: EntityManager,
    applicationId: string,
  ): Promise<HistoryEntryView[]> {
    const entries = await manager.find(CaseHistoryEntryEntity, {
      where: { applicationId },
      order: { id: 'ASC' },
    });
    return entries.map((entry) => ({
      // Far below the largest integer JavaScript holds exactly.
      sequence: Number(entry.id),
      action: entry.action,
      actor: {
        id: entry.actorUserId,
        name: entry.actorName,
        role: entry.actorRole,
      },
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      summary: entry.summary,
      changes: entry.changes,
      simulated: entry.simulated,
      occurredAt: entry.occurredAt.toISOString(),
    }));
  }
}
