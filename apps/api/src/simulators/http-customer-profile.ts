import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type CustomerProfile,
  type CustomerProfilePort,
  RELEASE_PROVIDER_MODE,
  type StatementAnalysis,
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

  /**
   * The analysis of a customer's latest months of statements. An answer is
   * used only when it is about the customer and the months asked for and
   * its figures are whole and consistent: months covered within the months
   * asked, an average of zero when none is covered and above zero
   * otherwise. Anything else is the service not answering.
   */
  async analyseStatements(
    customerReference: string,
    months: number,
  ): Promise<StatementAnalysis> {
    const { status, body } = await callOutside(
      SIMULATED_CUSTOMER_PROFILE,
      `${baseOf(this.config.get('CUSTOMER_PROFILE_URL', { infer: true }))}/customers/${encodeURIComponent(customerReference)}/statement-analysis?months=${months}`,
      { waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }) },
    );
    if (
      status !== 200 ||
      !isRecord(body) ||
      body.customerReference !== customerReference ||
      !isReference(body.accountReference) ||
      body.monthsAsked !== months ||
      !Number.isInteger(body.monthsCovered) ||
      (body.monthsCovered as number) < 0 ||
      (body.monthsCovered as number) > months ||
      !isCentavos(body.averageMonthlyIncomeCentavos) ||
      (body.monthsCovered === 0) !== (body.averageMonthlyIncomeCentavos === 0)
    ) {
      throw new Error(
        'The customer profile service gave a statement analysis that cannot be used.',
      );
    }
    return {
      provider: {
        provider: SIMULATED_CUSTOMER_PROFILE,
        mode: RELEASE_PROVIDER_MODE,
      },
      customerReference,
      accountReference: body.accountReference,
      monthsAsked: months,
      monthsCovered: body.monthsCovered as number,
      averageMonthlyIncomeCentavos: body.averageMonthlyIncomeCentavos,
    };
  }
}
