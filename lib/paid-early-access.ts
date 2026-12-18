/**
 * Brevo single opt-in + instant welcome email integration for InterviewKGB
 * Wave 2 / Paid Early Access signups (exclusively Brevo list ID 4).
 *
 * Flow:
 *   1. Validates payload, honeypot, and email format.
 *   2. Inspects existing Brevo contact state (`GET /v3/contacts/{email}`):
 *      - Preserves existing Wave 1 / Free Founding Beta (list ID 3) members
 *        untouched.
 *      - Handles already-subscribed Wave 2 (list ID 4) contacts gracefully
 *        without erroring or resending duplicate welcome emails.
 *      - Respects blocklisted / unsubscribed contacts.
 *   3. Immediately adds/updates the contact into Brevo list ID 4 via
 *      `POST /v3/contacts` with `updateEnabled: true` (no DOI verification
 *      step or confirmation click required).
 *   4. Immediately sends a plain-text welcome email from Patryk via
 *      `POST /v3/smtp/email`. If the welcome email fails after the contact was
 *      added to list ID 4, logs the failure gracefully without failing signup.
 *
 * Isolation guarantees:
 *   - Rejects configuration if `BREVO_PAID_EARLY_ACCESS_LIST_ID` matches
 *     `BREVO_WISHLIST_LIST_ID`.
 *   - Always passes `listIds: [paidListId]` only — never adds Wave 2 leads to
 *     list ID 3 and never moves/removes existing contacts.
 */
import {
  BREVO_CONTACTS_BASE_URL,
  DEFAULT_BREVO_TIMEOUT_MS,
  UNSUBSCRIBED_CONTACT_MESSAGE,
  isValidEmail,
  normalizeEmail,
  parsePositiveInteger,
} from "./brevo-doi.ts";

export const BREVO_SMTP_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

export const DEFAULT_BREVO_SENDER_EMAIL = "hello@interviewkgb.com";
export const DEFAULT_BREVO_SENDER_NAME = "InterviewKGB";

export const WAVE_2_WELCOME_SUBJECT =
  "You're on the InterviewKGB Wave 2 list";

export const WAVE_2_WELCOME_TEXT_CONTENT = [
  "Hey,",
  "",
  "Patryk here — thanks for reserving a Wave 2 Founding spot on InterviewKGB.",
  "",
  "We're onboarding Wave 1 testers right now and opening Wave 2 in small batches with simple usage-based pricing (no subscriptions).",
  "",
  "Quick question while you wait: which company and role are you targeting next? Hit reply and let me know — I read every response and it helps us prioritize what we build next.",
  "",
  "— Patryk",
  "Founder, InterviewKGB",
].join("\n");

export const PAID_SUBSCRIBED_SUCCESS_MESSAGE =
  "You're in! Your Wave 2 Founding spot is reserved. Watch your inbox for a quick note from Patryk.";

export const PAID_ALREADY_CONFIRMED_MESSAGE =
  "You're already on the InterviewKGB Wave 2 Founding list. Watch your inbox for onboarding updates as Wave 2 opens.";

export const PAID_ALREADY_FREE_BETA_MESSAGE =
  "This email address is already confirmed on the Wave 1 Free Founding Beta list. You already have free beta access—no Wave 2 signup is needed.";

const INVALID_EMAIL_MESSAGE = "Please enter a valid email address.";
const INVALID_BODY_MESSAGE = "Invalid request body.";
const RATE_LIMITED_MESSAGE =
  "Too many requests. Please wait a moment and try again.";
const SERVICE_UNAVAILABLE_MESSAGE =
  "Signup is temporarily unavailable. Please try again later.";
const UPSTREAM_ERROR_MESSAGE =
  "Unable to process your signup right now. Please try again shortly.";

export interface PaidEarlyAccessConfig {
  apiKey: string;
  freeListId: number;
  paidListId: number;
  senderEmail: string;
  senderName: string;
}

export type PaidConfigResult =
  | { ok: true; config: PaidEarlyAccessConfig }
  | { ok: false; invalidVars: string[]; reason?: string };

export type PaidEarlyAccessSuccessState =
  | "subscribed"
  | "already_confirmed"
  | "already_free_beta";

export type PaidEarlyAccessResponse =
  | {
      status: number;
      body: {
        ok: true;
        state: PaidEarlyAccessSuccessState;
        message: string;
        email?: string;
      };
    }
  | {
      status: number;
      body: {
        error: string;
      };
    };

export interface PaidEarlyAccessSubmissionOptions {
  body: unknown;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  logError?: (message: string, meta?: Record<string, unknown>) => void;
}

interface BrevoContactState {
  emailBlacklisted: boolean;
  listIds: number[];
  listUnsubscribed: number[];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePaidEarlyAccessConfig(
  env: Record<string, string | undefined>
): PaidConfigResult {
  const invalidVars: string[] = [];

  const apiKey =
    typeof env.BREVO_API_KEY === "string" ? env.BREVO_API_KEY.trim() : "";
  if (!apiKey) invalidVars.push("BREVO_API_KEY");

  const freeListId = parsePositiveInteger(env.BREVO_WISHLIST_LIST_ID);
  if (freeListId === null) invalidVars.push("BREVO_WISHLIST_LIST_ID");

  const paidListId = parsePositiveInteger(env.BREVO_PAID_EARLY_ACCESS_LIST_ID);
  if (paidListId === null) {
    invalidVars.push("BREVO_PAID_EARLY_ACCESS_LIST_ID");
  }

  const rawSenderEmail =
    typeof env.BREVO_SENDER_EMAIL === "string"
      ? env.BREVO_SENDER_EMAIL.trim()
      : "";
  const senderEmail = rawSenderEmail || DEFAULT_BREVO_SENDER_EMAIL;
  if (!isValidEmail(senderEmail)) {
    invalidVars.push("BREVO_SENDER_EMAIL");
  }

  const rawSenderName =
    typeof env.BREVO_SENDER_NAME === "string"
      ? env.BREVO_SENDER_NAME.trim()
      : "";
  const senderName = rawSenderName || DEFAULT_BREVO_SENDER_NAME;

  if (
    invalidVars.length > 0 ||
    freeListId === null ||
    paidListId === null
  ) {
    return { ok: false, invalidVars };
  }

  if (paidListId === freeListId) {
    return {
      ok: false,
      invalidVars: ["BREVO_PAID_EARLY_ACCESS_LIST_ID"],
      reason: "paid_list_matches_free_list",
    };
  }

  return {
    ok: true,
    config: {
      apiKey,
      freeListId,
      paidListId,
      senderEmail,
      senderName,
    },
  };
}

async function readBrevoErrorCode(response: Response): Promise<string | null> {
  try {
    const data = (await response.json()) as unknown;
    if (isPlainRecord(data) && typeof data.code === "string") {
      return data.code;
    }
  } catch {
    // Non-JSON or empty error payload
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
  operation: "contact_lookup" | "contact_create",
  logError: (message: string, meta?: Record<string, unknown>) => void
): PaidEarlyAccessResponse {
  if (status === 401 || status === 403) {
    logError("[paid-early-access] Brevo authentication or permission error", {
      operation,
      status,
      code: brevoCode,
    });
    return { status: 503, body: { error: SERVICE_UNAVAILABLE_MESSAGE } };
  }

  if (status === 429) {
    logError("[paid-early-access] Brevo rate limit reached", {
      operation,
      status,
      code: brevoCode,
    });
    return { status: 429, body: { error: RATE_LIMITED_MESSAGE } };
  }

  logError("[paid-early-access] Brevo request returned an unexpected error", {
    operation,
    status,
    code: brevoCode,
  });
  return { status: 502, body: { error: UPSTREAM_ERROR_MESSAGE } };
}

async function sendWave2WelcomeEmail({
  config,
  recipientEmail,
  fetchImpl,
  timeoutMs,
  logError,
}: {
  config: PaidEarlyAccessConfig;
  recipientEmail: string;
  fetchImpl: typeof fetch;
  timeoutMs: number;
  logError: (message: string, meta?: Record<string, unknown>) => void;
}): Promise<void> {
  const emailResult = await fetchWithTimeout(
    fetchImpl,
    BREVO_SMTP_EMAIL_ENDPOINT,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": config.apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: config.senderName,
          email: config.senderEmail,
        },
        replyTo: {
          name: config.senderName,
          email: config.senderEmail,
        },
        to: [{ email: recipientEmail }],
        subject: WAVE_2_WELCOME_SUBJECT,
        textContent: WAVE_2_WELCOME_TEXT_CONTENT,
      }),
    },
    timeoutMs
  );

  if (!emailResult.ok) {
    logError(
      "[paid-early-access] Welcome email failed after contact was added to Brevo list",
      {
        operation: "welcome_email",
        reason: emailResult.isTimeout ? "timeout" : "network_error",
      }
    );
    return;
  }

  const emailResponse = emailResult.response;
  if (emailResponse.status === 201 || emailResponse.status === 202) {
    return;
  }

  const brevoCode = await readBrevoErrorCode(emailResponse);
  logError(
    "[paid-early-access] Welcome email returned non-success status after contact was added to Brevo list",
    {
      operation: "welcome_email",
      status: emailResponse.status,
      code: brevoCode,
    }
  );
}

export async function handlePaidEarlyAccessSubmission({
  body,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_BREVO_TIMEOUT_MS,
  logError = (message, meta) => console.error(message, meta ?? ""),
}: PaidEarlyAccessSubmissionOptions): Promise<PaidEarlyAccessResponse> {
  if (!isPlainRecord(body)) {
    return { status: 400, body: { error: INVALID_BODY_MESSAGE } };
  }

  // Honeypot anti-bot check: silently accept without calling Brevo or logging PII.
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return {
      status: 200,
      body: {
        ok: true,
        state: "subscribed",
        message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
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

  const configResult = parsePaidEarlyAccessConfig(env);
  if (!configResult.ok) {
    logError(
      "[paid-early-access] Missing or invalid Paid Early Access configuration",
      {
        invalidVars: configResult.invalidVars,
        reason: configResult.reason,
      }
    );
    return { status: 503, body: { error: SERVICE_UNAVAILABLE_MESSAGE } };
  }

  const { config } = configResult;

  // Step 1: Inspect existing Brevo contact state while preserving list isolation.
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
    logError("[paid-early-access] Brevo contact lookup failed", {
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
      logError("[paid-early-access] Brevo contact lookup returned invalid JSON", {
        operation: "contact_lookup",
        status: lookupResponse.status,
      });
      return { status: 502, body: { error: UPSTREAM_ERROR_MESSAGE } };
    }

    const contact = parseBrevoContactRecord(contactJson);
    if (!contact) {
      logError(
        "[paid-early-access] Brevo contact lookup returned unexpected shape",
        {
          operation: "contact_lookup",
          status: lookupResponse.status,
        }
      );
      return { status: 502, body: { error: UPSTREAM_ERROR_MESSAGE } };
    }

    const isUnsubscribed =
      contact.emailBlacklisted ||
      contact.listUnsubscribed.includes(config.paidListId);

    if (isUnsubscribed) {
      return { status: 409, body: { error: UNSUBSCRIBED_CONTACT_MESSAGE } };
    }

    if (contact.listIds.includes(config.paidListId)) {
      return {
        status: 200,
        body: {
          ok: true,
          state: "already_confirmed",
          message: PAID_ALREADY_CONFIRMED_MESSAGE,
          email: normalizedEmail,
        },
      };
    }

    if (contact.listIds.includes(config.freeListId)) {
      return {
        status: 200,
        body: {
          ok: true,
          state: "already_free_beta",
          message: PAID_ALREADY_FREE_BETA_MESSAGE,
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

  // Step 2: Immediately add/update contact in Brevo List #4 (single opt-in).
  const createResult = await fetchWithTimeout(
    fetchImpl,
    BREVO_CONTACTS_BASE_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": config.apiKey,
      },
      body: JSON.stringify({
        email: normalizedEmail,
        listIds: [config.paidListId],
        updateEnabled: true,
      }),
    },
    timeoutMs
  );

  if (!createResult.ok) {
    logError("[paid-early-access] Brevo contact creation failed", {
      operation: "contact_create",
      reason: createResult.isTimeout ? "timeout" : "network_error",
    });
    return {
      status: createResult.isTimeout ? 504 : 502,
      body: { error: UPSTREAM_ERROR_MESSAGE },
    };
  }

  const createResponse = createResult.response;

  if (createResponse.status === 201 || createResponse.status === 204) {
    // Step 3: Send plain-text welcome email; never fail signup if email dispatch errors.
    await sendWave2WelcomeEmail({
      config,
      recipientEmail: normalizedEmail,
      fetchImpl,
      timeoutMs,
      logError,
    });

    return {
      status: 201,
      body: {
        ok: true,
        state: "subscribed",
        message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
        email: normalizedEmail,
      },
    };
  }

  const brevoCode = await readBrevoErrorCode(createResponse);

  if (createResponse.status === 400 && brevoCode === "duplicate_parameter") {
    return {
      status: 200,
      body: {
        ok: true,
        state: "already_confirmed",
        message: PAID_ALREADY_CONFIRMED_MESSAGE,
        email: normalizedEmail,
      },
    };
  }

  return mapCommonBrevoFailure(
    createResponse.status,
    brevoCode,
    "contact_create",
    logError
  );
}
