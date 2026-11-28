// @ts-check
import {
  createService,
  createStore,
  HttpError,
  isKey,
  isText,
  reference,
} from "@whitebank/sim-kit";

export const SIMULATED_E_SIGNATURE = "simulated-e-signature";

/**
 * @typedef {{
 *   envelopeReference: string,
 *   applicationReference: string,
 *   signerReference: string,
 *   signerName: string,
 *   signed: boolean,
 *   signedByReference: string | null,
 *   signedAt: string | null,
 *   signatureReference: string | null,
 * }} Envelope
 * @typedef {{
 *   envelopes: (Envelope & { idempotencyKey: string })[],
 *   nextEnvelope: number,
 *   nextSignature: number,
 * }} State
 */

/**
 * An e-signature service that is not one (ADR-005 R6). It prepares an
 * envelope for one signer, once for each key, and records that signer's
 * signature once. There is no document in the envelope and no certificate
 * behind the signature: both are a reference and a time. It calls nothing,
 * and everything it returns says that it is simulated.
 *
 * @param {{ dataDir?: string, holdMs?: number }} [options]
 */
export function createESignature({ dataDir, holdMs } = {}) {
  const store = createStore({
    dir: dataDir,
    file: "e-signature.json",
    /** @returns {State} */
    initial: () => ({ envelopes: [], nextEnvelope: 1, nextSignature: 1 }),
  });
  const { state } = store;
  // A state file written before envelopes became a list held them in an
  // object under their references, with their keys in another. It is read
  // as what it meant.
  if (!Array.isArray(state.envelopes)) {
    const old = /** @type {any} */ (state);
    const keyOf = Object.fromEntries(
      Object.entries(old.byKey ?? {}).map(([key, reference]) => [
        reference,
        key,
      ]),
    );
    state.envelopes = Object.values(old.envelopes ?? {}).map((envelope) => ({
      ...envelope,
      idempotencyKey: keyOf[envelope.envelopeReference] ?? "",
    }));
    delete old.byKey;
  }

  // Envelopes are a list, searched by value. A reference or a key is a
  // caller's text, and text such as "constructor" must be one like any
  // other: it is never used to index an object.

  /** @param {string} envelopeReference */
  const find = (envelopeReference) => {
    const envelope = state.envelopes.find(
      (one) => one.envelopeReference === envelopeReference,
    );
    if (!envelope) {
      throw new HttpError(404, "There is no envelope with this reference.");
    }
    return envelope;
  };

  /**
   * An envelope as it is returned: without the key it was prepared under,
   * which is its preparer's.
   * @param {Envelope & { idempotencyKey: string }} envelope
   * @returns {Envelope}
   */
  const shown = (envelope) => ({
    envelopeReference: envelope.envelopeReference,
    applicationReference: envelope.applicationReference,
    signerReference: envelope.signerReference,
    signerName: envelope.signerName,
    signed: envelope.signed,
    signedByReference: envelope.signedByReference,
    signedAt: envelope.signedAt,
    signatureReference: envelope.signatureReference,
  });

  /** @param {unknown} body */
  const fields = (body) =>
    /** @type {Record<string, unknown>} */ (
      typeof body === "object" && body !== null ? body : {}
    );

  return createService({
    name: "e-signature service",
    provider: SIMULATED_E_SIGNATURE,
    holdMs,
    routes: [
      {
        // Prepares an envelope, once for each key: a key already used
        // returns the envelope first prepared with it.
        method: "POST",
        path: "/envelopes",
        handle: ({ body }) => {
          const request = fields(body);
          if (!isKey(request.idempotencyKey)) {
            throw new HttpError(
              400,
              "An envelope needs an idempotency key of 1 to 100 printable ASCII characters.",
            );
          }
          if (!isKey(request.signerReference) || !isText(request.signerName)) {
            throw new HttpError(
              400,
              "An envelope needs the reference and the name of its signer.",
            );
          }
          if (!isKey(request.applicationReference)) {
            throw new HttpError(
              400,
              "An envelope needs the reference of the application it is for.",
            );
          }

          const made = state.envelopes.find(
            (one) => one.idempotencyKey === request.idempotencyKey,
          );
          if (made) return { status: 200, body: shown(made) };

          const envelope = {
            idempotencyKey: request.idempotencyKey,
            envelopeReference: reference("ENV", state.nextEnvelope),
            applicationReference: request.applicationReference,
            signerReference: request.signerReference,
            signerName: request.signerName,
            signed: false,
            signedByReference: null,
            signedAt: null,
            signatureReference: null,
          };
          state.nextEnvelope += 1;
          state.envelopes.push(envelope);
          store.save();
          return { status: 201, body: shown(envelope) };
        },
      },
      {
        method: "GET",
        path: "/envelopes/:reference",
        handle: ({ params }) => ({ body: shown(find(params.reference)) }),
      },
      {
        // Records the signer's signature, once: a second signing returns
        // the first. Only the signer the envelope was prepared for may sign.
        method: "POST",
        path: "/envelopes/:reference/signature",
        handle: ({ params, body }) => {
          const request = fields(body);
          if (!isKey(request.signerReference)) {
            throw new HttpError(400, "A signature needs the signer's reference.");
          }
          const envelope = find(params.reference);
          if (request.signerReference !== envelope.signerReference) {
            throw new HttpError(
              422,
              "This envelope was prepared for another signer.",
            );
          }
          if (envelope.signed) return { status: 200, body: shown(envelope) };

          envelope.signed = true;
          envelope.signedByReference = request.signerReference;
          envelope.signedAt = new Date().toISOString();
          envelope.signatureReference = reference("SIG", state.nextSignature);
          state.nextSignature += 1;
          store.save();
          return { status: 201, body: shown(envelope) };
        },
      },
    ],
  });
}
