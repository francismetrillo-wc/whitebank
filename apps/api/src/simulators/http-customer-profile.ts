import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type CustomerProfile,
  type CustomerProfilePort,
  RELEASE_PROVIDER_MODE,
} from '@whitebank/contracts';
import type { EnvironmentVariables } from '../config/env.validation';
import {
  baseOf,
  callOutside,
  isCentavos,
  isRecord,
  isReference,
} from './outside-http';

export const SIMULATED_CUSTOMER_PROFILE = 'simulated-customer-profile';

/**
 * The adapter to the customer profile service, which in this release is a
 * simulation that runs as a process of its own
 * (simulated-services/customer-profile). It is asked in edition 2.0 only.
 *
 * A customer the service does not know is not an answer: lending asks only
 * about customers it holds, so "not found" there is a fault between the
 * two systems, and is treated as the service not answering.
 */
@Injectable()
export class HttpCustomerProfile implements CustomerProfilePort {
  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async getProfile(customerReference: string): Promise<CustomerProfile> {
    const { status, body } = await callOutside(
      SIMULATED_CUSTOMER_PROFILE,
      `${baseOf(this.config.get('CUSTOMER_PROFILE_URL', { infer: true }))}/customers/${encodeURIComponent(customerReference)}`,
      { waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }) },
    );
    if (
      status !== 200 ||
      !isRecord(body) ||
      body.customerReference !== customerReference ||
      !isCentavos(body.monthlyIncomeCentavos) ||
      body.monthlyIncomeCentavos === 0 ||
      !isCentavos(body.monthlyObligationsCentavos)
    ) {
      throw new Error(
        'The customer profile service gave an answer that cannot be used.',
      );
    }
    const account = body.account;
    if (
      account !== null &&
      !(isRecord(account) && isReference(account.accountReference))
    ) {
      throw new Error(
        'The customer profile service gave an account that cannot be used.',
      );
    }
    return {
      provider: {
        provider: SIMULATED_CUSTOMER_PROFILE,
        mode: RELEASE_PROVIDER_MODE,
      },
      customerReference,
      monthlyIncomeCentavos: body.monthlyIncomeCentavos,
      monthlyObligationsCentavos: body.monthlyObligationsCentavos,
      account:
        account === null
          ? null
          : { accountReference: account.accountReference as string },
    };
  }
}
