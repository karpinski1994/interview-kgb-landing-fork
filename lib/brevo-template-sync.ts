/**
 * Brevo Double Opt-In (DOI) transactional template synchronization helper.
 *
 * Supports two independent locally managed templates:
 *   1. `free-beta` (default):
 *      - File: `emails/early-access-confirmation.html`
 *      - Env : `BREVO_DOI_TEMPLATE_ID`
 *   2. `paid-early-access`:
 *      - File: `emails/paid-early-access-confirmation.html`
 *      - Env : `BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID`
 *      - Guardrail: NEVER falls back to `BREVO_DOI_TEMPLATE_ID` and refuses to
 *        overwrite it if both env vars contain the same numeric ID.
 *
 * Official endpoints used:
 *   - POST /v3/smtp/templates              (create when target template ID is unset)
 *   - PUT  /v3/smtp/templates/{templateId} (update when target template ID is set)
 *   - GET  /v3/smtp/templates/{templateId} (verify isActive === true and doiTemplate === true)
 *
 * Security:
 *   - Uses the server-side `api-key` header.
 *   - Never prints, logs, or returns `BREVO_API_KEY`.
 */
import { isValidEmail, parsePositiveInteger } from "./brevo-doi.ts";

export const BREVO_SMTP_TEMPLATES_BASE_URL =
  "https://api.brevo.com/v3/smtp/templates";

export const DEFAULT_TEMPLATE_FILE = "emails/early-access-confirmation.html";
export const DEFAULT_TEMPLATE_NAME =
  "InterviewKGB Early Access Confirmation (DOI)";
export const DEFAULT_TEMPLATE_SUBJECT =
  "Confirm your InterviewKGB beta access";

export const PAID_TEMPLATE_FILE = "emails/paid-early-access-confirmation.html";
export const PAID_TEMPLATE_NAME =
  "InterviewKGB Paid Early Access Confirmation (DOI)";
export const PAID_TEMPLATE_SUBJECT =
  "Confirm your InterviewKGB Paid Early Access interest";

export const DEFAULT_TEMPLATE_TAG = "optin";
export const REQUIRED_DOI_PLACEHOLDER = "{{ params.DOIurl }}";
export const DISALLOWED_DOI_PLACEHOLDER = "{{ doubleoptin }}";
export const DEFAULT_SYNC_TIMEOUT_MS = 10_000;

export type BrevoTemplateTarget = "free-beta" | "paid-early-access";

export interface BrevoTemplateDefinition {
  target: BrevoTemplateTarget;
  label: string;
  filePath: string;
  envVarName: "BREVO_DOI_TEMPLATE_ID" | "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID";
  otherEnvVarName:
    | "BREVO_DOI_TEMPLATE_ID"
    | "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID";
  templateName: string;
  subject: string;
  tag: string;
}

export const BREVO_TEMPLATE_DEFINITIONS: Record<
  BrevoTemplateTarget,
  BrevoTemplateDefinition
> = {
  "free-beta": {
    target: "free-beta",
    label: "Free Founding Beta",
    filePath: DEFAULT_TEMPLATE_FILE,
    envVarName: "BREVO_DOI_TEMPLATE_ID",
    otherEnvVarName: "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID",
    templateName: DEFAULT_TEMPLATE_NAME,
    subject: DEFAULT_TEMPLATE_SUBJECT,
    tag: DEFAULT_TEMPLATE_TAG,
  },
  "paid-early-access": {
    target: "paid-early-access",
    label: "Paid Early Access",
    filePath: PAID_TEMPLATE_FILE,
    envVarName: "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID",
    otherEnvVarName: "BREVO_DOI_TEMPLATE_ID",
    templateName: PAID_TEMPLATE_NAME,
    subject: PAID_TEMPLATE_SUBJECT,
    tag: DEFAULT_TEMPLATE_TAG,
  },
};

export interface TemplateSyncConfig {
  target: BrevoTemplateTarget;
  envVarName: BrevoTemplateDefinition["envVarName"];
  apiKey: string;
  senderEmail: string;
  senderName: string;
  templateId: number | null;
}

export type TemplateSyncConfigResult =
  | { ok: true; config: TemplateSyncConfig }
  | { ok: false; invalidVars: string[]; message: string };

export type TemplateHtmlValidationResult =
  | { ok: true }
  | { ok: false; message: string };

export interface SyncBrevoTemplateOptions {
  env: Record<string, string | undefined>;
  htmlContent: string;
  target?: BrevoTemplateTarget;
  templateName?: string;
  subject?: string;
  tag?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export type SyncBrevoTemplateResult =
  | {
      ok: true;
      target: BrevoTemplateTarget;
      envVarName: BrevoTemplateDefinition["envVarName"];
      action: "created" | "updated";
      templateId: number;
      isActive: true;
      doiTemplate: true;
    }
  | {
      ok: false;
      target: BrevoTemplateTarget;
      templateId?: number;
      status?: number;
      code?: string | null;
      error: string;
    };

export type CliTargetParseResult =
  | { ok: true; target: BrevoTemplateTarget }
  | { ok: false; message: string };

export function parseTemplateCliTarget(argv: string[]): CliTargetParseResult {
  let selected: string | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--template") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        return {
          ok: false,
          message:
            "Missing value for --template. Expected 'free-beta' or 'paid-early-access'.",
        };
      }
      selected = next.trim();
      i += 1;
    } else if (arg.startsWith("--template=")) {
      selected = arg.slice("--template=".length).trim();
    } else {
      return {
        ok: false,
        message: `Unknown argument '${arg}'. Supported usage: --template free-beta | paid-early-access`,
      };
    }
  }

  if (selected === null || selected === "free-beta") {
    return { ok: true, target: "free-beta" };
  }

  if (selected === "paid-early-access") {
    return { ok: true, target: "paid-early-access" };
  }

  return {
    ok: false,
    message: `Unsupported template '${selected}'. Expected 'free-beta' or 'paid-early-access'.`,
  };
}

export function validateTemplateHtml(
  htmlContent: string
): TemplateHtmlValidationResult {
  const trimmed = htmlContent.trim();
  if (trimmed.length < 10) {
    return {
      ok: false,
      message: "Template HTML is empty or too short for Brevo.",
    };
  }

  if (trimmed.includes(DISALLOWED_DOI_PLACEHOLDER)) {
    return {
      ok: false,
      message: `Template HTML contains ${DISALLOWED_DOI_PLACEHOLDER}; Brevo API DOI templates must use ${REQUIRED_DOI_PLACEHOLDER} instead.`,
    };
  }

  if (!trimmed.includes(REQUIRED_DOI_PLACEHOLDER)) {
    return {
      ok: false,
      message: `Template HTML must contain the Brevo DOI placeholder ${REQUIRED_DOI_PLACEHOLDER}.`,
    };
  }

  return { ok: true };
}

export function parseTemplateSyncConfig(
  env: Record<string, string | undefined>,
  target: BrevoTemplateTarget = "free-beta"
): TemplateSyncConfigResult {
  const def = BREVO_TEMPLATE_DEFINITIONS[target];
  const invalidVars: string[] = [];

  const apiKey =
    typeof env.BREVO_API_KEY === "string" ? env.BREVO_API_KEY.trim() : "";
  if (!apiKey) invalidVars.push("BREVO_API_KEY");

  const senderEmail =
    typeof env.BREVO_SENDER_EMAIL === "string"
      ? env.BREVO_SENDER_EMAIL.trim()
      : "";
  if (!senderEmail || !isValidEmail(senderEmail)) {
    invalidVars.push("BREVO_SENDER_EMAIL");
  }

  const senderName =
    typeof env.BREVO_SENDER_NAME === "string"
      ? env.BREVO_SENDER_NAME.trim()
      : "";
  if (!senderName) invalidVars.push("BREVO_SENDER_NAME");

  // Strictly read ONLY this target's own template ID env var — never fall back
  // to the other template's ID.
  const rawTemplateId =
    typeof env[def.envVarName] === "string" ? env[def.envVarName]!.trim() : "";

  let templateId: number | null = null;
  if (rawTemplateId.length > 0) {
    const parsedId = parsePositiveInteger(rawTemplateId);
    if (parsedId === null) {
      invalidVars.push(def.envVarName);
    } else {
      templateId = parsedId;
    }
  }

  if (invalidVars.length > 0) {
    return {
      ok: false,
      invalidVars,
      message: `Missing or invalid environment variables: ${invalidVars.join(", ")}.`,
    };
  }

  // Guardrail: refuse to overwrite the other template if both env vars share an ID.
  const otherId = parsePositiveInteger(env[def.otherEnvVarName]);
  if (templateId !== null && otherId !== null && templateId === otherId) {
    return {
      ok: false,
      invalidVars: [def.envVarName],
      message: `${def.envVarName} (${templateId}) must not equal ${def.otherEnvVarName} (${otherId}). Refusing to overwrite the other DOI template.`,
    };
  }

  return {
    ok: true,
    config: {
      target,
      envVarName: def.envVarName,
      apiKey,
      senderEmail,
      senderName,
      templateId,
    },
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readSafeBrevoError(
  response: Response,
  secretToRedact: string
): Promise<{ code: string | null; summary: string }> {
  let code: string | null = null;
  let message: string | null = null;

  try {
    const data = (await response.json()) as unknown;
    if (isPlainRecord(data)) {
      if (typeof data.code === "string") code = data.code;
      if (typeof data.message === "string") message = data.message;
    }
  } catch {
    // Non-JSON or empty error payload
  }

  const sanitizedMessage = message
    ? message.split(secretToRedact).join("[REDACTED]")
    : null;

  const parts = [`HTTP ${response.status}`];
  if (code) parts.push(`code=${code}`);
  if (sanitizedMessage) parts.push(sanitizedMessage);

  return { code, summary: parts.join(" — ") };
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

export async function syncBrevoDoiTemplate({
  env,
  htmlContent,
  target = "free-beta",
  templateName,
  subject,
  tag,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_SYNC_TIMEOUT_MS,
}: SyncBrevoTemplateOptions): Promise<SyncBrevoTemplateResult> {
  const def = BREVO_TEMPLATE_DEFINITIONS[target];
  const resolvedName = templateName ?? def.templateName;
  const resolvedSubject = subject ?? def.subject;
  const resolvedTag = tag ?? def.tag;

  const htmlCheck = validateTemplateHtml(htmlContent);
  if (!htmlCheck.ok) {
    return { ok: false, target, error: htmlCheck.message };
  }

  const configResult = parseTemplateSyncConfig(env, target);
  if (!configResult.ok) {
    return { ok: false, target, error: configResult.message };
  }

  const { config } = configResult;
  const payload = {
    templateName: resolvedName,
    subject: resolvedSubject,
    sender: {
      name: config.senderName,
      email: config.senderEmail,
    },
    htmlContent,
    isActive: true,
    tag: resolvedTag,
  };

  let action: "created" | "updated";
  let resolvedTemplateId: number;

  if (config.templateId === null) {
    action = "created";
    const createResult = await fetchWithTimeout(
      fetchImpl,
      BREVO_SMTP_TEMPLATES_BASE_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "api-key": config.apiKey,
        },
        body: JSON.stringify(payload),
      },
      timeoutMs
    );

    if (!createResult.ok) {
      return {
        ok: false,
        target,
        error: createResult.isTimeout
          ? "Timed out while creating the Brevo template."
          : "Network error while creating the Brevo template.",
      };
    }

    const createResponse = createResult.response;
    if (createResponse.status !== 201) {
      const err = await readSafeBrevoError(createResponse, config.apiKey);
      return {
        ok: false,
        target,
        status: createResponse.status,
        code: err.code,
        error: `Failed to create Brevo template (${err.summary}).`,
      };
    }

    let createdBody: unknown;
    try {
      createdBody = await createResponse.json();
    } catch {
      return {
        ok: false,
        target,
        status: createResponse.status,
        error:
          "Brevo template creation succeeded (201) but returned invalid JSON.",
      };
    }

    const rawId = isPlainRecord(createdBody) ? createdBody.id : null;
    if (
      typeof rawId !== "number" ||
      !Number.isSafeInteger(rawId) ||
      rawId <= 0
    ) {
      return {
        ok: false,
        target,
        status: createResponse.status,
        error:
          "Brevo template creation response did not include a valid numeric template ID.",
      };
    }

    resolvedTemplateId = rawId;
  } else {
    action = "updated";
    resolvedTemplateId = config.templateId;
    const updateUrl = `${BREVO_SMTP_TEMPLATES_BASE_URL}/${resolvedTemplateId}`;

    const updateResult = await fetchWithTimeout(
      fetchImpl,
      updateUrl,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "api-key": config.apiKey,
        },
        body: JSON.stringify(payload),
      },
      timeoutMs
    );

    if (!updateResult.ok) {
      return {
        ok: false,
        target,
        templateId: resolvedTemplateId,
        error: updateResult.isTimeout
          ? `Timed out while updating Brevo template ${resolvedTemplateId}.`
          : `Network error while updating Brevo template ${resolvedTemplateId}.`,
      };
    }

    const updateResponse = updateResult.response;
    if (updateResponse.status !== 204) {
      const err = await readSafeBrevoError(updateResponse, config.apiKey);
      return {
        ok: false,
        target,
        templateId: resolvedTemplateId,
        status: updateResponse.status,
        code: err.code,
        error: `Failed to update Brevo template ${resolvedTemplateId} (${err.summary}).`,
      };
    }
  }

  // Verify the saved template is active and recognized by Brevo as DOI-compatible.
  const verifyUrl = `${BREVO_SMTP_TEMPLATES_BASE_URL}/${resolvedTemplateId}`;
  const verifyResult = await fetchWithTimeout(
    fetchImpl,
    verifyUrl,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        "api-key": config.apiKey,
      },
    },
    timeoutMs
  );

  if (!verifyResult.ok) {
    return {
      ok: false,
      target,
      templateId: resolvedTemplateId,
      error: verifyResult.isTimeout
        ? `Template ${resolvedTemplateId} was ${action}, but timed out while verifying DOI compatibility.`
        : `Template ${resolvedTemplateId} was ${action}, but a network error occurred while verifying DOI compatibility.`,
    };
  }

  const verifyResponse = verifyResult.response;
  if (verifyResponse.status !== 200) {
    const err = await readSafeBrevoError(verifyResponse, config.apiKey);
    return {
      ok: false,
      target,
      templateId: resolvedTemplateId,
      status: verifyResponse.status,
      code: err.code,
      error: `Template ${resolvedTemplateId} was ${action}, but verification via GET failed (${err.summary}).`,
    };
  }

  let verifiedBody: unknown;
  try {
    verifiedBody = await verifyResponse.json();
  } catch {
    return {
      ok: false,
      target,
      templateId: resolvedTemplateId,
      error: `Template ${resolvedTemplateId} verification returned invalid JSON.`,
    };
  }

  if (!isPlainRecord(verifiedBody)) {
    return {
      ok: false,
      target,
      templateId: resolvedTemplateId,
      error: `Template ${resolvedTemplateId} verification returned an unexpected payload.`,
    };
  }

  const isActive = verifiedBody.isActive === true;
  const doiTemplate = verifiedBody.doiTemplate === true;

  if (!isActive || !doiTemplate) {
    const problems: string[] = [];
    if (!isActive) problems.push(`isActive=${String(verifiedBody.isActive)}`);
    if (!doiTemplate) {
      problems.push(`doiTemplate=${String(verifiedBody.doiTemplate)}`);
    }

    return {
      ok: false,
      target,
      templateId: resolvedTemplateId,
      error:
        `Brevo template ${resolvedTemplateId} failed DOI verification (${problems.join(", ")}). ` +
        `Ensure the template uses ${REQUIRED_DOI_PLACEHOLDER}, has tag "${resolvedTag}", is activated, and uses a verified Brevo sender.`,
    };
  }

  return {
    ok: true,
    target,
    envVarName: config.envVarName,
    action,
    templateId: resolvedTemplateId,
    isActive: true,
    doiTemplate: true,
  };
}
