import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CORE_BANKING_PORT,
  CREDIT_BUREAU_PORT,
  CUSTOMER_PROFILE_PORT,
  DISBURSEMENT_PORT,
  ESIGNATURE_PORT,
  FRAUD_CHECK_PORT,
  LOAN_QUOTE_PORT,
  SCREENING_PORT,
} from '@whitebank/contracts';
import { HttpCustomerProfile } from './http-customer-profile';
import { HttpESignature } from './http-e-signature';
import { HttpFraudCheck } from './http-fraud-check';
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
 * Edition 2.0 adds services that are simulated outside this process
 * (ADR-005 R6). Their adapters are bound here like any other, and reach
 * them over HTTP at addresses of this repository's own services. In
 * edition 1.0 they are bound and never asked.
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
    SimulatedCoreBanking,
    { provide: CORE_BANKING_PORT, useExisting: SimulatedCoreBanking },
    // The core's quote is a port of its own, behind the same simulator.
    { provide: LOAN_QUOTE_PORT, useExisting: SimulatedCoreBanking },
    { provide: DISBURSEMENT_PORT, useClass: SimulatedDisbursement },
    { provide: FRAUD_CHECK_PORT, useClass: HttpFraudCheck },
    { provide: CUSTOMER_PROFILE_PORT, useClass: HttpCustomerProfile },
    { provide: ESIGNATURE_PORT, useClass: HttpESignature },
  ],
  exports: [
    CREDIT_BUREAU_PORT,
    SCREENING_PORT,
    CORE_BANKING_PORT,
    DISBURSEMENT_PORT,
    FRAUD_CHECK_PORT,
    CUSTOMER_PROFILE_PORT,
    ESIGNATURE_PORT,
    LOAN_QUOTE_PORT,
    SimulatorSwitches,
  ],
})
export class SimulatorsModule {}
