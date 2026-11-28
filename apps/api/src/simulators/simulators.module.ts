import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CORE_BANKING_PORT,
  CREDIT_BUREAU_PORT,
  DISBURSEMENT_PORT,
  SCREENING_PORT,
} from '@whitebank/contracts';
import { SimulatedCoreBanking } from './simulated-core-banking';
import { SimulatedCreditBureau } from './simulated-credit-bureau';
import { SimulatedDisbursement } from './simulated-disbursement';
import { SimulatedScreening } from './simulated-screening';
import { SimulationController } from './simulation.controller';
import { SimulatorSettingEntity } from './simulator-setting.entity';
import { SimulatorSwitches } from './simulator-switches.service';

/**
 * The only place where a port is bound to an adapter (ADR-003 R8).
 *
 * In this release every adapter is a simulator. The lending modules ask
 * their container for a port (the credit bureau's, the screening
 * service's, core banking's, the disbursement service's) and import
 * nothing from this folder; a lint rule enforces that. Replacing a
 * simulator with a real provider is a new adapter bound here.
 *
 * Global, so that asking for a port does not require importing this module.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SimulatorSettingEntity])],
  controllers: [SimulationController],
  providers: [
    SimulatorSwitches,
    { provide: CREDIT_BUREAU_PORT, useClass: SimulatedCreditBureau },
    { provide: SCREENING_PORT, useClass: SimulatedScreening },
    { provide: CORE_BANKING_PORT, useClass: SimulatedCoreBanking },
    { provide: DISBURSEMENT_PORT, useClass: SimulatedDisbursement },
  ],
  exports: [
    CREDIT_BUREAU_PORT,
    SCREENING_PORT,
    CORE_BANKING_PORT,
    DISBURSEMENT_PORT,
    SimulatorSwitches,
  ],
})
export class SimulatorsModule {}
