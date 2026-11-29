// @ts-check
/**
 * What the simulated services outside lending share (ADR-005 R6 to R8).
 *
 * Each of them is one process built from the three parts here: an HTTP
 * server that speaks JSON, a control that makes the next call fail once,
 * and a store that keeps the service's state in one file. There is nothing
 * else: no framework and no dependency outside Node's standard library.
 */
export {
  createService,
  HttpError,
  READ_FOR_DISPLAY,
  startFromEnvironment,
} from "./server.js";
export { createStore } from "./store.js";
export {
  CALL_BEHAVIOURS,
  isCentavos,
  isKey,
  isText,
  reference,
} from "./values.js";
