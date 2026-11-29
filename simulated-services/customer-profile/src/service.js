// @ts-check
import {
  createService,
  createStore,
  HttpError,
  isCentavos,
  isKey,
  isText,
  reference,
} from "@whitebank/sim-kit";
import { firstIncome, firstState } from "./customers.js";

export const SIMULATED_CUSTOMER_PROFILE = "simulated-customer-profile";

/** Where the `months` of a query reaches the route. */
const MONTHS_HEADER = "x-statement-months";

/** How many of an account's transactions a profile shows, newest first. */
const LATEST_TRANSACTIONS = 20;

/**
 * A customer profile service that is not one (ADR-005 R6). It holds five
 * synthetic customers, each with an income, obligations and a savings
 * account, and credits an account once for each key it is given. It calls
 * nothing, and everything it returns says that it is simulated.
 *
 * @param {{ dataDir?: string, holdMs?: number }} [options]
 */
export function createCustomerProfile({ dataDir, holdMs } = {}) {
  const store = createStore({
    dir: dataDir,
    file: "customer-profile.json",
    initial: firstState,
  });
  const { state } = store;
  // A state file written before credits became a list held them in an
  // object under their keys. It is read as what it meant.
  if (!Array.isArray(state.credits)) {
    state.credits = Object.entries(
      /** @type {Record<string, any>} */ (state.credits ?? {}),
    ).map(([key, credit]) => ({ key, ...credit }));
  }

  /** @param {import("./customers.js").Customer} customer */
  const profile = (customer) => ({
    customerReference: customer.customerReference,
    fullName: customer.fullName,
    monthlyIncomeCentavos: customer.monthlyIncomeCentavos,
    monthlyObligationsCentavos: customer.monthlyObligationsCentavos,
    account: customer.account && {
      accountReference: customer.account.accountReference,
      kind: customer.account.kind,
      balanceCentavos: customer.account.balanceCentavos,
      transactions: customer.account.transactions
        .slice(-LATEST_TRANSACTIONS)
        .reverse(),
    },
  });

  /**
   * The months of income held for a customer, oldest first. State written
   * before income was held has none: a known customer has the seeded months.
   * @param {import("./customers.js").Customer} customer
   */
  const incomeOf = (customer) =>
    Array.isArray(customer.incomeMonths)
      ? customer.incomeMonths
      : firstIncome(customer.customerReference);

  const service = createService({
    name: "customer profile service",
    provider: SIMULATED_CUSTOMER_PROFILE,
    holdMs,
    routes: [
      {
        method: "GET",
        path: "/customers",
        handle: () => ({
          body: {
            customers: [...state.customers]
              .sort((a, b) =>
                a.customerReference < b.customerReference ? -1 : 1,
              )
              .map(({ customerReference, fullName }) => ({
                customerReference,
                fullName,
              })),
          },
        }),
      },
      {
        method: "GET",
        path: "/customers/:reference",
        handle: ({ params }) => {
          const customer = state.customers.find(
            (one) => one.customerReference === params.reference,
          );
          if (!customer) {
            throw new HttpError(404, "There is no customer with this reference.");
          }
          return { body: profile(customer) };
        },
      },
      {
        // A step, not a screen's refresh: the failure control applies.
        method: "GET",
        path: "/customers/:reference/statement-analysis",
        handle: ({ params, headers }) => {
          const customer = state.customers.find(
            (one) => one.customerReference === params.reference,
          );
          if (!customer) {
            throw new HttpError(404, "There is no customer with this reference.");
          }
          const asked = headers[MONTHS_HEADER];
          if (typeof asked !== "string" || !/^([1-9]|1[0-2])$/.test(asked)) {
            throw new HttpError(
              400,
              "months must be a whole number from 1 to 12.",
            );
          }
          const monthsAsked = Number(asked);
          const months = incomeOf(customer).slice(-monthsAsked);
          const total = months.reduce((sum, one) => sum + one.incomeCentavos, 0);
          return {
            body: {
              customerReference: customer.customerReference,
              accountReference: customer.account?.accountReference ?? null,
              monthsAsked,
              monthsCovered: months.length,
              averageMonthlyIncomeCentavos:
                months.length === 0 ? 0 : Math.floor(total / months.length),
              months: months.map(({ month, incomeCentavos }) => ({
                month,
                incomeCentavos,
              })),
            },
          };
        },
      },
      {
        // Credits an account, once for each key: a key already used returns
        // the transaction first made with it and credits nothing more. The
        // look-up, the change and the save are one synchronous step.
        method: "POST",
        path: "/accounts/:reference/credits",
        handle: ({ params, body }) => {
          const request = /** @type {Record<string, unknown>} */ (
            typeof body === "object" && body !== null ? body : {}
          );
          if (!isKey(request.idempotencyKey)) {
            throw new HttpError(
              400,
              "A credit needs an idempotency key of 1 to 100 printable ASCII characters.",
            );
          }
          if (!isCentavos(request.amountCentavos)) {
            throw new HttpError(
              400,
              "The amount must be a whole number of centavos above zero.",
            );
          }
          if (!isText(request.description)) {
            throw new HttpError(400, "A credit needs a description.");
          }

          const account = state.customers
            .map((customer) => customer.account)
            .find((one) => one?.accountReference === params.reference);
          if (!account) {
            throw new HttpError(404, "There is no account with this reference.");
          }

          // The keys are a list, searched by value. A key is a caller's
          // text, and text such as "constructor" must be a key like any
          // other: it is never used to index an object.
          const made = state.credits.find(
            (credit) => credit.key === request.idempotencyKey,
          );
          if (made) {
            return {
              status: 200,
              body: {
                accountReference: made.accountReference,
                transaction: made.transaction,
              },
            };
          }
          if (
            !Number.isSafeInteger(
              account.balanceCentavos + request.amountCentavos,
            )
          ) {
            throw new HttpError(400, "The balance would be too large to hold.");
          }

          account.balanceCentavos += request.amountCentavos;
          const transaction = {
            reference: reference("TXN", state.nextTransaction),
            description: request.description,
            amountCentavos: request.amountCentavos,
            balanceAfterCentavos: account.balanceCentavos,
            at: new Date().toISOString(),
          };
          state.nextTransaction += 1;
          account.transactions.push(transaction);
          state.credits.push({
            key: request.idempotencyKey,
            accountReference: account.accountReference,
            transaction,
          });
          store.save();
          return {
            status: 201,
            body: { accountReference: account.accountReference, transaction },
          };
        },
      },
    ],
  });

  // The kit hands a route its parameters, body and headers, not the query.
  // The one query this service reads is carried to its route in a header
  // of this service's own, set (or removed) on every request so that a
  // caller cannot send it.
  service.server.prependListener("request", (request) => {
    const query = new URL(request.url ?? "/", "http://service").searchParams;
    const given = query.getAll("months");
    if (given.length === 1) request.headers[MONTHS_HEADER] = given[0];
    else delete request.headers[MONTHS_HEADER];
  });

  return service;
}
