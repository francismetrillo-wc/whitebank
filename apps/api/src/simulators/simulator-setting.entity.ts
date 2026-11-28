import { Column, Entity, PrimaryColumn } from 'typeorm';
import { DEFAULT_TENANT_ID } from '../common/tenant';

/**
 * The simulated services whose next call can be made to fail, in the order
 * a loan meets them: the two a decision asks, then the two a booking asks.
 */
export const SIMULATED_SERVICES = [
  'CREDIT_BUREAU',
  'SCREENING',
  'CORE_BANKING',
  'DISBURSEMENT',
] as const;
export type SimulatedService = (typeof SIMULATED_SERVICES)[number];

/** How a simulated service answers a call. */
export const CALL_BEHAVIOURS = ['OK', 'OUTAGE', 'TIMEOUT'] as const;
export type CallBehaviour = (typeof CALL_BEHAVIOURS)[number];

/** How one simulated service will answer its next call. */
@Entity('simulator_settings')
export class SimulatorSettingEntity {
  @PrimaryColumn({ type: 'text' })
  service!: SimulatedService;

  @Column({ name: 'tenant_id', type: 'text', default: DEFAULT_TENANT_ID })
  tenantId!: string;

  @Column({ name: 'next_call', type: 'text', default: 'OK' })
  nextCall!: CallBehaviour;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @Column({ name: 'updated_by_user_id', type: 'uuid', nullable: true })
  updatedByUserId!: string | null;
}
