// @ts-check
import { startFromEnvironment } from "@whitebank/sim-kit";
import { createESignature } from "./service.js";

await startFromEnvironment(createESignature({ dataDir: process.env.DATA_DIR }));
