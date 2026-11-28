// @ts-check
import { startFromEnvironment } from "@whitebank/sim-kit";
import { createFraudCheck } from "./service.js";

await startFromEnvironment(createFraudCheck());
