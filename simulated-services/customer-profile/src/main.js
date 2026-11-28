// @ts-check
import { startFromEnvironment } from "@whitebank/sim-kit";
import { createCustomerProfile } from "./service.js";

await startFromEnvironment(
  createCustomerProfile({ dataDir: process.env.DATA_DIR }),
);
