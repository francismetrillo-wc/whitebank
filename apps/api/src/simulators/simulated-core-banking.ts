import { Injectable } from '@nestjs/common';
import {
  type CoreBankingPort,
  type LoanAccount,
  type LoanQuote,
  type LoanQuotePort,
  type LoanQuoteRequest,
  type OpenLoanAccountRequest,
  ProviderUnavailableError,
  RELEASE_PROVIDER_MODE,
  type RepaymentInstalment,
} from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import { repaymentSchedule, TermsRefusedError } from './repayment-schedule';
import { SimulatorSwitches } from './simulator-switches.service';

export const SIMULATED_CORE_BANKING = 'simulated-core-banking';

/** A day for the schedule function when only amounts are wanted. */
const QUOTE_DATE = '2000-01-01';

/** One account as the simulator's own table returns it. */
interface StoredAccount {
  account_reference: string;
  principal_centavos: string;
  tenor_months: number;
  monthly_rate_bp: number;
  interest_centavos: string;
  total_repayable_centavos: string;
  opened_on: string;
  schedule: RepaymentInstalment[];
}

/**
 * A core banking system that is not one. It opens loan accounts in a table
 * of its own in this repository, calculates each one's repayment schedule,
 * and calls nothing outside. Everything it returns says so.
 *
 * It is idempotent on the request's key (ADR-004 R3). It keeps one row for
 * each key: the insert does nothing when the key is already there, and the
 * row for the key is then read and returned. A second call with a key,
 * arriving later or at the same moment, with the same terms or others,
 * therefore opens nothing and returns the account first opened under it.
 *
 * Each statement is committed as it runs, on a connection of its own: this
 * is a provider's own storage, never part of a lending transaction.
 */
@Injectable()
export class SimulatedCoreBanking implements CoreBankingPort, LoanQuotePort {
  constructor(
    private readonly dataSource: DataSource,
    private readonly switches: SimulatorSwitches,
  ) {}

  async openLoanAccount(request: OpenLoanAccountRequest): Promise<LoanAccount> {
    const behaviour = await this.switches.takeNext('CORE_BANKING');
    if (behaviour === 'OUTAGE') {
      // An outage: nothing is done.
      throw new ProviderUnavailableError(SIMULATED_CORE_BANKING, 'OUTAGE');
    }
    const account = await this.open(request);
    if (behaviour === 'TIMEOUT') {
      // A timeout: the work was done and committed, and the answer is lost.
      // That is the failure a retry has to survive (ADR-004 R8). Nothing is
      // held while the caller waits and gives up by itself.
      return new Promise<LoanAccount>(() => {});
    }
    return account;
  }

  /**
   * What a loan on these terms would cost, by the arithmetic an account is
   * opened with: the same function, so a quote and the account later
   * opened on its terms cannot differ. It opens nothing and stores
   * nothing, and so takes no key (ADR-005 R10). Like any call, it uses up
   * a failure armed at core banking.
   */
  async quoteLoan(request: LoanQuoteRequest): Promise<LoanQuote> {
    const behaviour = await this.switches.takeNext('CORE_BANKING');
    if (behaviour === 'OUTAGE') {
      throw new ProviderUnavailableError(SIMULATED_CORE_BANKING, 'OUTAGE');
    }
    if (behaviour === 'TIMEOUT') {
      // Nothing to have done: a quote changes nothing. The answer is lost.
      return new Promise<LoanQuote>(() => {});
    }
    // An instalment's amount does not depend on the day the account is
    // opened; only its due date does, and a quote gives no dates. Any day
    // the schedule accepts serves.
    const schedule = repaymentSchedule({
      principalCentavos: request.principalCentavos,
      tenorMonths: request.tenorMonths,
      monthlyRateBp: request.monthlyRateBp,
      openingDate: QUOTE_DATE,
    });
    const instalments = schedule.instalments;
    return {
      provider: {
        provider: SIMULATED_CORE_BANKING,
        mode: RELEASE_PROVIDER_MODE,
      },
      principalCentavos: request.principalCentavos,
      tenorMonths: request.tenorMonths,
      monthlyRateBp: request.monthlyRateBp,
      interestCentavos: schedule.interestCentavos,
      totalRepayableCentavos: schedule.totalRepayableCentavos,
      instalments: instalments.length,
      regularInstalmentCentavos: instalments[0].amountCentavos,
      lastInstalmentCentavos:
        instalments[instalments.length - 1].amountCentavos,
    };
  }

  private async open(request: OpenLoanAccountRequest): Promise<LoanAccount> {
    if (typeof request.idempotencyKey !== 'string' || !request.idempotencyKey) {
      throw new TermsRefusedError('A request needs an idempotency key.');
    }
    // Refuses terms it cannot calculate exactly, before anything is stored.
    const schedule = repaymentSchedule({
      principalCentavos: request.principalCentavos,
      tenorMonths: request.tenorMonths,
      monthlyRateBp: request.monthlyRateBp,
      openingDate: request.openingDate,
    });

    // The key is the conflict target, by name: a clash on anything else is
    // an error and is not swallowed.
    await this.dataSource.query(
      `INSERT INTO simulated_core_accounts (
         idempotency_key, application_reference, borrower_reference,
         principal_centavos, tenor_months, monthly_rate_bp,
         interest_centavos, total_repayable_centavos, opened_on, schedule
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [
        request.idempotencyKey,
        request.applicationReference,
        request.borrower.reference,
        request.principalCentavos,
        request.tenorMonths,
        request.monthlyRateBp,
        schedule.interestCentavos,
        schedule.totalRepayableCentavos,
        request.openingDate,
        JSON.stringify(schedule.instalments),
      ],
    );
    // What is held under the key: this call's account, or the one an
    // earlier call opened.
    const rows = await this.dataSource.query<StoredAccount[]>(
      `SELECT account_reference,
              principal_centavos::text, tenor_months, monthly_rate_bp,
              interest_centavos::text, total_repayable_centavos::text,
              to_char(opened_on, 'YYYY-MM-DD') AS opened_on, schedule
       FROM simulated_core_accounts
       WHERE idempotency_key = $1`,
      [request.idempotencyKey],
    );
    const stored = rows[0];
    if (!stored) {
      throw new Error('The simulated core lost an account it had just opened.');
    }

    return {
      provider: {
        provider: SIMULATED_CORE_BANKING,
        mode: RELEASE_PROVIDER_MODE,
      },
      accountReference: stored.account_reference,
      principalCentavos: Number(stored.principal_centavos),
      tenorMonths: stored.tenor_months,
      monthlyRateBp: stored.monthly_rate_bp,
      interestCentavos: Number(stored.interest_centavos),
      totalRepayableCentavos: Number(stored.total_repayable_centavos),
      openedOn: stored.opened_on,
      schedule: stored.schedule,
    };
  }
}
