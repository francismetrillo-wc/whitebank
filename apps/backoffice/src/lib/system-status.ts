import "server-only";
import { cache } from "react";
import { getSystemStatus } from "./api";

/**
 * What the API says of itself, asked once for a request however many parts
 * of a page want to know: the header's edition mark, and whether the live
 * updates are switched on. Nothing is kept from one request to the next.
 */
export const systemStatusOnce = cache(getSystemStatus);
