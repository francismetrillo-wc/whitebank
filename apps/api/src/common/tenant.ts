/**
 * This release serves one bank. Every table still carries a tenant id, set
 * to this value, so that serving a second bank later is a data change and
 * not a schema rewrite (PRD requirement LND-NFR-007).
 */
export const DEFAULT_TENANT_ID = 'whitebank';
