/**
 * Brevo Double Opt-In (DOI) integration for InterviewKGB early-access signups.
 *
 * Official endpoints used:
 *   1. GET  https://api.brevo.com/v3/contacts/{identifier}?identifierType=email_id
 *      Checks existing contact state (already confirmed on Wishlist vs
 *      previously unsubscribed/blocklisted vs new/awaiting confirmation).
 *   2. GET  https://api.brevo.com/v3/contacts/lists/{listId}/contacts
 *      Checks live confirmed subscriber capacity (50 spots max) before
 *      triggering DOI so signups stop once the Founding Beta is full.
 *   3. POST https://api.brevo.com/v3/contacts/doubleOptinConfirmation
 *      Initiates Brevo's DOI confirmation email flow. Documented success
 *      statuses: 201 Created and 204 No Content.
 *
 * Authentication:
 *   `api-key` header (server-side secret, never exposed to client bundles).
 */
import {
  FOUNDING_BETA_CAPACITY,
  claimPendingBetaSpot,
  fetchBetaSpots,
  releasePendingBetaSpot,
} from "./brevo-spots.ts";

export const BREVO_CONTACTS_BASE_URL = "https://api.brevo.com/v3/contacts";
export const BREVO_DOI_ENDPOINT = `${BREVO_CONTACTS_BASE_URL}/doubleOptinConfirmation`;

export const DEFAULT_BREVO_TIMEOUT_MS = 8_000;
export const MAX_REQUEST_BODY_BYTES = 2_048;

export const CONFIRMATION_SUCCESS_MESSAGE =
  "Check your inbox for a confirmation email. You must confirm your email address before joining the InterviewKGB Founding Beta Wishlist.";

export const ALREADY_CONFIRMED_MESSAGE =
  "This email address is already confirmed on the InterviewKGB Founding Beta Wishlist. No new confirmation email was sent.";

export const UNSUBSCRIBED_CONTACT_MESSAGE =
  "This email address was previously unsubscribed and cannot receive an automated confirmation email. Please contact us if you would like to rejoin.";

export const DUPLICATE_CONTACT_MESSAGE =
  "This email address is already registered. No new confirmation email was sent.";

export const BETA_SOLD_OUT_MESSAGE =
  "All 50 Founding Beta spots have been filled. Signups are currently closed.";

export const BETA_PENDING_FULL_MESSAGE =
  "All remaining Founding Beta spots currently have pending email confirmations. Please check back shortly in case a spot reopens.";

const INVALID_EMAIL_MESSAGE = "Please enter a valid email address.";
const INVALID_BODY_MESSAGE = "Invalid request body.";
const PAYLOAD_TOO_LARGE_MESSAGE = "Request payload is too large.";
const RATE_LIMITED_MESSAGE =
  "Too many requests. Please wait a moment and try again.";
const SERVICE_UNAVAILABLE_MESSAGE =
  "Signup is temporarily unavailable. Please try again later.";
const UPSTREAM_ERROR_MESSAGE =
  "Unable to process your signup right now. Please try again shortly.";

export interface BrevoDoiConfig {
  apiKey: string;
  wishlistListId: number;
  doiTemplateId: number;
  successUrl: string;
}

export type BrevoConfigResult =
  | { ok: true; config: BrevoDoiConfig }
  | { ok: false; invalidVars: string[] };

export type EarlyAccessSuccessState =
  | "confirmation_sent"
  | "already_confirmed";

export type EarlyAccessResponse =
  | {
      status: number;
      body: {
        ok: true;
        state: EarlyAccessSuccessState;
        message: string;
        email?: string;
      };
    }
  | { status: number; body: { error: string; soldOut?: boolean } };

export type BoundedJsonResult =
  | { ok: true; body: unknown }
  | { ok: false; status: 400 | 413; error: string };

export interface EarlyAccessSubmissionOptions {
  body: unknown;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  capacity?: number;
  logError?: (message: string, meta?: Record<string, unknown>) => void;
}

interface BrevoContactState {
  emailBlacklisted: boolean;
  listIds: number[];
  listUnsubscribed: number[];
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  const normalized = normalizeEmail(value);
  if (normalized.length === 0 || normalized.length > 254) return false;

  const atIndex = normalized.indexOf("@");
  if (atIndex <= 0 || atIndex !== normalized.lastIndexOf("@")) return false;

  const localPart = normalized.slice(0, atIndex);
  const domainPart = normalized.slice(atIndex + 1);
  if (localPart.length > 64 || domainPart.length < 3) return false;

  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized);
}

export function parsePositiveInteger(raw: string | undefined): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return null;

  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseHttpUrl(raw: string | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseBrevoConfig(
  env: Record<string, string | undefined>
): BrevoConfigResult {
  const invalidVars: string[] = [];

  const apiKey =
    typeof env.BREVO_API_KEY === "string" ? env.BREVO_API_KEY.trim() : "";
  if (!apiKey) invalidVars.push("BREVO_API_KEY");

  const wishlistListId = parsePositiveInteger(env.BREVO_WISHLIST_LIST_ID);
  if (wishlistListId === null) invalidVars.push("BREVO_WISHLIST_LIST_ID");

  const doiTemplateId = parsePositiveInteger(env.BREVO_DOI_TEMPLATE_ID);
  if (doiTemplateId === null) invalidVars.push("BREVO_DOI_TEMPLATE_ID");

  const successUrl = parseHttpUrl(env.BREVO_SUCCESS_URL);
  if (successUrl === null) invalidVars.push("BREVO_SUCCESS_URL");

  if (
    invalidVars.length > 0 ||
    wishlistListId === null ||
    doiTemplateId === null ||
    successUrl === null
  ) {
    return { ok: false, invalidVars };
  }

  return {
    ok: true,
    config: {
      apiKey,
      wishlistListId,
      doiTemplateId,
      successUrl,
    },
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Reads and parses a JSON request body while enforcing a strict byte ceiling
 * before calling `JSON.parse`. Protects against both declared oversized
 * `Content-Length` headers and chunked/undeclared oversized payloads.
 */
export async function readBoundedJsonBody(
  request: Request,
  maxBytes: number = MAX_REQUEST_BODY_BYTES
): Promise<BoundedJsonResult> {
  const declaredLengthHeader = request.headers.get("content-length");
  if (declaredLengthHeader !== null) {
    const declaredLength = Number(declaredLengthHeader.trim());
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, status: 413, error: PAYLOAD_TOO_LARGE_MESSAGE };
    }
  }

  let rawBytes: Uint8Array;
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, status: 413, error: PAYLOAD_TOO_LARGE_MESSAGE };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, error: INVALID_BODY_MESSAGE };
    } finally {
      reader.releaseLock();
    }

    rawBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      rawBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    try {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > maxBytes) {
        return { ok: false, status: 413, error: PAYLOAD_TOO_LARGE_MESSAGE };
      }
      rawBytes = new Uint8Array(buffer);
    } catch {
      return { ok: false, status: 400, error: INVALID_BODY_MESSAGE };
    }
  }

  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(rawBytes);
  if (!rawText.trim()) {
    return { ok: false, status: 400, error: INVALID_BODY_MESSAGE };
  }

  try {
    return { ok: true, body: JSON.parse(rawText) as unknown };
  } catch {
    return { ok: false, status: 400, error: INVALID_BODY_MESSAGE };
  }
}

async function readBrevoErrorCode(response: Response): Promise<string | null> {
  try {
    const data = (await response.json()) as unknown;
    if (isPlainRecord(data) && typeof data.code === "string") {
      return data.code;
    }
  } catch {
    // Non-JSON or empty response body
  }
  return null;
}

function parseBrevoContactRecord(data: unknown): BrevoContactState | null {
  if (!isPlainRecord(data)) return null;

  const emailBlacklisted = data.emailBlacklisted === true;
  const listIds = Array.isArray(data.listIds)
    ? data.listIds.filter(
        (id): id is number => typeof id === "number" && Number.isInteger(id)
      )
    : [];
  const listUnsubscribed = Array.isArray(data.listUnsubscribed)
    ? data.listUnsubscribed.filter(
        (id): id is number => typeof id === "number" && Number.isInteger(id)
      )
    : [];

  return { emailBlacklisted, listIds, listUnsubscribed };
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<{ ok: true; response: Response } | { ok: false; isTimeout: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
    return { ok: true, response };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");
    return { ok: false, isTimeout };
  } finally {
    clearTimeout(timer);
  }
}

function mapCommonBrevoFailure(
  status: number,
  brevoCode: string | null,
  operation: "contact_lookup" | "doi_create",
  logError: (message: string, meta?: Record<string, unknown>) => void
): EarlyAccessResponse {
  if (status === 401 || status === 403) {
    logError("[early-access] Brevo authentication or permission error", {
      operation,
      status,
      code: brevoCode,
    });
    return { status: 503, body: { error: SERVICE_UNAVAILABLE_MESSAGE } };
  }

  if (status === 429) {
    logError("[early-access] Brevo rate limit reached", {
      operation,
      status,
      code: brevoCode,
    });
    return { status: 429, body: { error: RATE_LIMITED_MESSAGE } };
  }

  logError("[early-access] Brevo request returned an unexpected error", {
    operation,
    status,
    code: brevoCode,
  });
  return { status: 502, body: { error: UPSTREAM_ERROR_MESSAGE } };
}

export async function handleEarlyAccessSubmission({
  body,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_BREVO_TIMEOUT_MS,
  capacity = FOUNDING_BETA_CAPACITY,
  logError = (message, meta) => console.error(message, meta ?? ""),
}: EarlyAccessSubmissionOptions): Promise<EarlyAccessResponse> {
  if (!isPlainRecord(body)) {
    return { status: 400, body: { error: INVALID_BODY_MESSAGE } };
  }

  // Honeypot anti-bot check: silently accept without calling Brevo or logging PII.
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return {
      status: 200,
      body: {
        ok: true,
        state: "confirmation_sent",
        message: CONFIRMATION_SUCCESS_MESSAGE,
      },
    };
  }

  if (typeof body.email !== "string") {
    return { status: 400, body: { error: INVALID_EMAIL_MESSAGE } };
  }

  const normalizedEmail = normalizeEmail(body.email);
  if (!isValidEmail(normalizedEmail)) {
    return { status: 400, body: { error: INVALID_EMAIL_MESSAGE } };
  }

  const configResult = parseBrevoConfig(env);
  if (!configResult.ok) {
    logError("[early-access] Missing or invalid Brevo environment configuration", {
      invalidVars: configResult.invalidVars,
    });
    return { status: 503, body: { error: SERVICE_UNAVAILABLE_MESSAGE } };
  }

  const { config } = configResult;

  // Step 1: Check existing contact state so already-confirmed or unsubscribed
  // contacts are handled honestly without misleading "check your inbox" copy.
  //
  // Brevo API behavior note:
  // `GET /v3/contacts/{identifier}` does not expose a separate "pending DOI"
  // field. A brand-new visitor and a visitor who submitted DOI but has not yet
  // clicked the confirmation link both return 404 (document_not_found) until
  // confirmation completes, or 200 without `wishlistListId` in `listIds` if
  // the contact already existed on another list. In both cases, proceeding to
  // `POST /v3/contacts/doubleOptinConfirmation` triggers (or re-triggers) the
  // confirmation email.
  const lookupUrl = `${BREVO_CONTACTS_BASE_URL}/${encodeURIComponent(normalizedEmail)}?identifierType=email_id`;
  const lookupResult = await fetchWithTimeout(
    fetchImpl,
    lookupUrl,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        "api-key": config.apiKey,
      },
    },
    timeoutMs
  );

  if (!lookupResult.ok) {
    logError("[early-access] Brevo contact lookup failed", {
      operation: "contact_lookup",
      reason: lookupResult.isTimeout ? "timeout" : "network_error",
    });
    return {
      status: lookupResult.isTimeout ? 504 : 502,
      body: { error: UPSTREAM_ERROR_MESSAGE },
    };
  }

  const lookupResponse = lookupResult.response;
  if (lookupResponse.status === 200) {
    let contactJson: unknown;
    try {
      contactJson = await lookupResponse.json();
    } catch {
      logError("[early-access] Brevo contact lookup returned invalid JSON", {
        operation: "contact_lookup",
        status: lookupResponse.status,
      });
      return { status: 502, body: { error: UPSTREAM_ERROR_MESSAGE } };
    }

    const contact = parseBrevoContactRecord(contactJson);
    if (!contact) {
      logError("[early-access] Brevo contact lookup returned unexpected shape", {
        operation: "contact_lookup",
        status: lookupResponse.status,
      });
      return { status: 502, body: { error: UPSTREAM_ERROR_MESSAGE } };
    }

    const isUnsubscribed =
      contact.emailBlacklisted ||
      contact.listUnsubscribed.includes(config.wishlistListId);

    if (isUnsubscribed) {
      return { status: 409, body: { error: UNSUBSCRIBED_CONTACT_MESSAGE } };
    }

    if (contact.listIds.includes(config.wishlistListId)) {
      return {
        status: 200,
        body: {
          ok: true,
          state: "already_confirmed",
          message: ALREADY_CONFIRMED_MESSAGE,
          email: normalizedEmail,
        },
      };
    }
  } else if (lookupResponse.status !== 404) {
    const brevoCode = await readBrevoErrorCode(lookupResponse);
    return mapCommonBrevoFailure(
      lookupResponse.status,
      brevoCode,
      "contact_lookup",
      logError
    );
  }

  // Step 2: Check live confirmed + pending beta capacity before initiating
  // DOI so no new free beta signups are accepted once all 50 spots are full.
  const spotsResult = await fetchBetaSpots({
    env,
    fetchImpl,
    timeoutMs,
    capacity,
    logError,
  });

  if (!spotsResult.ok) {
    return {
      status: spotsResult.reason === "timeout" ? 504 : 503,
      body: { error: SERVICE_UNAVAILABLE_MESSAGE },
    };
  }

  // Step 3: When Upstash Redis is configured, atomically claim (or refresh) a
  // pending DOI reservation so concurrent signups at the 50th spot cannot
  // oversubscribe the Founding Beta cohort, while allowing a user who already
  // holds a pending reservation to resend their confirmation email.
  const claim = await claimPendingBetaSpot({
    normalizedEmail,
    confirmedSubscribers: spotsResult.data.confirmedSubscribers,
    confirmedEmailHashes: spotsResult.confirmedEmailHashes,
    capacity,
    env,
    fetchImpl,
    logError,
  });

  if (claim.status === "sold_out") {
    return {
      status: 409,
      body: { error: BETA_SOLD_OUT_MESSAGE, soldOut: true },
    };
  }

  if (claim.status === "skipped" && spotsResult.data.soldOut) {
    return {
      status: 409,
      body: { error: BETA_SOLD_OUT_MESSAGE, soldOut: true },
    };
  }

  // Step 4: Initiate Brevo Double Opt-In confirmation email.
  // Documented success statuses for POST /v3/contacts/doubleOptinConfirmation:
  //   - 201 Created (new DOI contact initialized)
  //   - 204 No Content (existing/pending DOI contact updated)
  const doiResult = await fetchWithTimeout(
    fetchImpl,
    BREVO_DOI_ENDPOINT,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": config.apiKey,
      },
      body: JSON.stringify({
        email: normalizedEmail,
        includeListIds: [config.wishlistListId],
        redirectionUrl: config.successUrl,
        templateId: config.doiTemplateId,
      }),
    },
    timeoutMs
  );

  if (!doiResult.ok) {
    if (claim.status === "claimed") {
      await releasePendingBetaSpot({ normalizedEmail, env, fetchImpl });
    }
    logError("[early-access] Brevo DOI request failed", {
      operation: "doi_create",
      reason: doiResult.isTimeout ? "timeout" : "network_error",
    });
    return {
      status: doiResult.isTimeout ? 504 : 502,
      body: { error: UPSTREAM_ERROR_MESSAGE },
    };
  }

  const doiResponse = doiResult.response;

  if (doiResponse.status === 201 || doiResponse.status === 204) {
    return {
      status: 201,
      body: {
        ok: true,
        state: "confirmation_sent",
        message: CONFIRMATION_SUCCESS_MESSAGE,
        email: normalizedEmail,
      },
    };
  }

  if (claim.status === "claimed") {
    await releasePendingBetaSpot({ normalizedEmail, env, fetchImpl });
  }

  const brevoCode = await readBrevoErrorCode(doiResponse);

  if (doiResponse.status === 400 && brevoCode === "duplicate_parameter") {
    return { status: 409, body: { error: DUPLICATE_CONTACT_MESSAGE } };
  }

  return mapCommonBrevoFailure(
    doiResponse.status,
    brevoCode,
    "doi_create",
    logError
  );
}
