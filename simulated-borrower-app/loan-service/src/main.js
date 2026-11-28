// @ts-check
import { startFromEnvironment } from "@whitebank/sim-kit";
import { createLoanService } from "./service.js";

/**
 * @param {string} name
 * @returns {string}
 */
const required = (name) => {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set. The loan service cannot start.`);
    process.exit(1);
  }
  return value;
};

await startFromEnvironment(
  createLoanService({
    lendingUrl: required("LENDING_URL"),
    customerProfileUrl: required("CUSTOMER_PROFILE_URL"),
    eSignatureUrl: required("ESIGNATURE_URL"),
    // Held here, on the server, and sent only to lending.
    channelKey: required("CHANNEL_API_KEY"),
    appOrigin: required("APP_ORIGIN"),
    upstreamWaitMs: Number(process.env.UPSTREAM_TIMEOUT_MS ?? 3000),
    lendingWaitMs: Number(process.env.LENDING_TIMEOUT_MS ?? 15000),
  }),
);
