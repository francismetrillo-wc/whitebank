import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Clock } from '../common/clock';
import {
  type CallBehaviour,
  SIMULATED_SERVICES,
  type SimulatedService,
  SimulatorSettingEntity,
} from './simulator-setting.entity';

export interface SimulatorSettingView {
  service: SimulatedService;
  /** How the service will answer its next call. */
  nextCall: CallBehaviour;
}

/**
 * The switches that make a simulated service fail.
 *
 * A failure is armed for one call. `takeNext` reads how the next call should
 * behave and sets it back to OK in a single statement, so exactly one call
 * fails even when two arrive together, and one demonstration cannot break
 * the next person's.
 */
@Injectable()
export class SimulatorSwitches {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  /** Every service's setting, in the order a loan meets the services. */
  async list(): Promise<SimulatorSettingView[]> {
    const settings = await this.dataSource.manager.find(SimulatorSettingEntity);
    const place = (service: SimulatedService) =>
      SIMULATED_SERVICES.indexOf(service);
    return settings
      .sort((a, b) => place(a.service) - place(b.service))
      .map(({ service, nextCall }) => ({ service, nextCall }));
  }

  async set(
    service: SimulatedService,
    nextCall: CallBehaviour,
    userId: string,
  ): Promise<SimulatorSettingView> {
    await this.dataSource.manager.update(SimulatorSettingEntity, service, {
      nextCall,
      updatedAt: this.clock.now(),
      updatedByUserId: userId,
    });
    return { service, nextCall };
  }

  /**
   * How this call should behave, used up as it is read. The row is locked,
   * read and reset in one statement: a second caller waits, and then finds
   * it already back to OK.
   */
  async takeNext(service: SimulatedService): Promise<CallBehaviour> {
    // TypeORM returns the rows of an UPDATE ... RETURNING as the first
    // element of a pair.
    const [rows] = await this.dataSource.manager.query<
      [{ behaviour: CallBehaviour }[], number]
    >(
      `UPDATE simulator_settings AS setting
       SET next_call = 'OK'
       FROM (
         SELECT service, next_call FROM simulator_settings
         WHERE service = $1
         FOR UPDATE
       ) AS before
       WHERE setting.service = before.service
       RETURNING before.next_call AS behaviour`,
      [service],
    );
    return rows[0]?.behaviour ?? 'OK';
  }
}
