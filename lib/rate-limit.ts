/**
 * Durable serverless rate limiter backed by Upstash Redis REST API.
 *
 * Trusted client IP extraction on Vercel:
 *   Per Vercel's Request Headers documentation
 *   (https://vercel.com/docs/headers/request-headers):
 *   - `x-vercel-forwarded-for` and `x-real-ip` carry the client's public IP
 *     observed by Vercel's edge, which overwrites incoming values to prevent
 *     IP spoofing. `x-vercel-forwarded-for` is preferred because standard
 *     `x-forwarded-for` may be overwritten when another proxy sits in front of
 *     Vercel.
 *   - Generic `x-forwarded-for` is intentionally ignored so client-supplied
 *     leftmost entries are never trusted.
 *   - Assumption / deployment caveat: if an external reverse proxy or CDN
 *     (e.g. Cloudflare) is placed in front of Vercel without Vercel's Trusted
 *     Proxy configuration, Vercel observes the proxy's IP rather than the end
 *     user's IP. In that topology, enforce per-client rate limiting at the
 *     upstream proxy/CDN or via Verified/Trusted Proxy configuration.
 *   - Outside Vercel (`VERCEL !== "1"`), forwarding headers are never assumed
 *     to be platform-overwritten, so client-supplied IP headers are ignored.
 *
 * Configuration semantics:
 *   - Both Upstash variables absent -> skipped with an explicit warning that
 *     an independent Vercel Firewall WAF rate-limit rule must be configured.
 *   - Partial configuration, non-HTTPS URL, malformed URL, or malformed token
 *     -> reported as a configuration error (fails closed with 503 rather than
 *     silently disabling rate limiting).
 *   - Valid Upstash configuration with a temporary Redis outage -> fails open
 *     so legitimate visitors are not unnecessarily blocked.
 *   - No in-memory fallback is provided because serverless runtimes do not
 *     share memory across instances.
 */
import { createHash } from "node:crypto";
import { isIP } from "node:net";

export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 10;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const DEFAULT_RATE_LIMIT_TIMEOUT_MS = 3_000;

const FIXED_WINDOW_LUA = [
  "local current = redis.call('INCR', KEYS[1])",
  "if current == 1 then",
  "  redis.call('PEXPIRE', KEYS[1], ARGV[1])",
  "end",
  "local ttl = redis.call('PTTL', KEYS[1])",
  "if ttl < 0 then",
  "  redis.call('PEXPIRE', KEYS[1], ARGV[1])",
  "  ttl = tonumber(ARGV[1])",
  "end",
  "return {current, ttl}",
].join("\n");

export interface UpstashRateLimitConfig {
  restUrl: string;
  restToken: string;
}

export type UpstashConfigReason =
  | "partial_config"
  | "non_https_url"
  | "malformed_url"
  | "malformed_token";

export type UpstashConfigResult =
  | { status: "configured"; config: UpstashRateLimitConfig }
  | { status: "missing" }
  | { status: "invalid"; invalidVars: string[]; reason: UpstashConfigReason };

export type RateLimitStatus =
  | "enforced_allowed"
  | "enforced_blocked"
  | "skipped_unconfigured"
  | "skipped_no_trusted_ip"
  | "failed_open_unavailable"
  | "config_error";

export interface RateLimitResult {
  status: RateLimitStatus;
  enforced: boolean;
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export interface CheckRateLimitOptions {
  request: Request;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  maxRequests?: number;
  windowMs?: number;
  timeoutMs?: number;
  keyPrefix?: string;
  logWarn?: (message: string, meta?: Record<string, unknown>) => void;
  logError?: (message: string, meta?: Record<string, unknown>) => void;
}

export function parseUpstashConfig(
  env: Record<string, string | undefined>
): UpstashConfigResult {
  const rawUrl =
    typeof env.UPSTASH_REDIS_REST_URL === "string"
      ? env.UPSTASH_REDIS_REST_URL.trim()
      : "";
  const rawToken =
    typeof env.UPSTASH_REDIS_REST_TOKEN === "string"
      ? env.UPSTASH_REDIS_REST_TOKEN.trim()
      : "";

  const hasUrl = rawUrl.length > 0;
  const hasToken = rawToken.length > 0;

  if (!hasUrl && !hasToken) {
    return { status: "missing" };
  }

  if (!hasUrl || !hasToken) {
    return {
      status: "invalid",
      invalidVars: !hasUrl
        ? ["UPSTASH_REDIS_REST_URL"]
        : ["UPSTASH_REDIS_REST_TOKEN"],
      reason: "partial_config",
    };
  }

  if (/\s/.test(rawToken)) {
    return {
      status: "invalid",
      invalidVars: ["UPSTASH_REDIS_REST_TOKEN"],
      reason: "malformed_token",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      status: "invalid",
      invalidVars: ["UPSTASH_REDIS_REST_URL"],
      reason: "malformed_url",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      status: "invalid",
      invalidVars: ["UPSTASH_REDIS_REST_URL"],
      reason: "non_https_url",
    };
  }

  if (!parsed.hostname || parsed.username || parsed.password) {
    return {
      status: "invalid",
      invalidVars: ["UPSTASH_REDIS_REST_URL"],
      reason: "malformed_url",
    };
  }

  return {
    status: "configured",
    config: {
      restUrl: rawUrl.replace(/\/+$/, ""),
      restToken: rawToken,
    },
  };
}

export function isTrustedVercelRuntime(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.VERCEL === "1";
}

function parseStrictIp(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return isIP(trimmed) !== 0 ? trimmed : null;
}

/**
 * Extracts a trusted client IP address only when running behind Vercel's edge
 * network (`VERCEL === "1"`).
 *
 * - Prefers `x-vercel-forwarded-for` (overwritten by Vercel's edge; if
 *   multiple hops exist, inspects only the rightmost edge-appended IP).
 * - Falls back to `x-real-ip` (single IP overwritten by Vercel's edge).
 * - Never trusts generic `x-forwarded-for` or unverified headers outside
 *   Vercel.
 * - Returns `null` when no trusted IP is available so callers never fall back
 *   to a shared `"unknown"` rate-limit key.
 */
export function extractTrustedClientIp(
  request: Request,
  env: Record<string, string | undefined> = process.env
): string | null {
  if (!isTrustedVercelRuntime(env)) {
    return null;
  }

  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const hops = vercelForwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const rightmost = hops[hops.length - 1] ?? null;
    const validHop = parseStrictIp(rightmost);
    if (validHop) {
      return validHop;
    }
  }

  const realIp = parseStrictIp(request.headers.get("x-real-ip"));
  if (realIp) {
    return realIp;
  }

  return null;
}

export function hashClientIdentifier(identifier: string): string {
  return createHash("sha256").update(identifier).digest("hex").slice(0, 32);
}

export async function checkEarlyAccessRateLimit({
  request,
  env = process.env,
  fetchImpl = fetch,
  maxRequests = DEFAULT_RATE_LIMIT_MAX_REQUESTS,
  windowMs = DEFAULT_RATE_LIMIT_WINDOW_MS,
  timeoutMs = DEFAULT_RATE_LIMIT_TIMEOUT_MS,
  keyPrefix = "rl:early-access",
  logWarn = (message, meta) => console.warn(message, meta ?? ""),
  logError = (message, meta) => console.error(message, meta ?? ""),
}: CheckRateLimitOptions): Promise<RateLimitResult> {
  const configResult = parseUpstashConfig(env);

  if (configResult.status === "missing") {
    logWarn(
      "[early-access] Upstash Redis rate limiting is not configured; configure an independent Vercel Firewall WAF rate-limit rule for POST /api/early-access."
    );
    return {
      status: "skipped_unconfigured",
      enforced: false,
      allowed: true,
      limit: maxRequests,
      remaining: maxRequests,
      retryAfterSeconds: 0,
    };
  }

  if (configResult.status === "invalid") {
    logError("[early-access] Invalid Upstash Redis rate-limit configuration", {
      invalidVars: configResult.invalidVars,
      reason: configResult.reason,
    });
    return {
      status: "config_error",
      enforced: false,
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSeconds: 0,
    };
  }

  const { config } = configResult;

  const trustedClientIp = extractTrustedClientIp(request, env);
  if (!trustedClientIp) {
    logError("[early-access] Skipping per-IP rate limit: no trusted client IP", {
      onVercel: isTrustedVercelRuntime(env),
    });
    return {
      status: "skipped_no_trusted_ip",
      enforced: false,
      allowed: true,
      limit: maxRequests,
      remaining: maxRequests,
      retryAfterSeconds: 0,
    };
  }

  const clientHash = hashClientIdentifier(trustedClientIp);
  const redisKey = `${keyPrefix}:${clientHash}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(config.restUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.restToken}`,
      },
      body: JSON.stringify([
        "EVAL",
        FIXED_WINDOW_LUA,
        "1",
        redisKey,
        String(windowMs),
      ]),
      signal: controller.signal,
    });

    if (!response.ok) {
      logError("[early-access] Upstash rate-limit check failed", {
        status: response.status,
      });
      // Fail open on transient store errors so legitimate visitors are not blocked.
      return {
        status: "failed_open_unavailable",
        enforced: false,
        allowed: true,
        limit: maxRequests,
        remaining: maxRequests,
        retryAfterSeconds: 0,
      };
    }

    const payload = (await response.json()) as unknown;
    const rawResult =
      typeof payload === "object" &&
      payload !== null &&
      "result" in payload &&
      Array.isArray((payload as { result: unknown }).result)
        ? (payload as { result: unknown[] }).result
        : null;

    const count = rawResult ? Number(rawResult[0]) : Number.NaN;
    const ttlMs = rawResult ? Number(rawResult[1]) : Number.NaN;

    if (!Number.isFinite(count) || count < 1) {
      logError("[early-access] Unexpected Upstash rate-limit payload");
      return {
        status: "failed_open_unavailable",
        enforced: false,
        allowed: true,
        limit: maxRequests,
        remaining: maxRequests,
        retryAfterSeconds: 0,
      };
    }

    const allowed = count <= maxRequests;
    const remaining = Math.max(0, maxRequests - count);
    const retryAfterSeconds = allowed
      ? 0
      : Math.max(
          1,
          Math.ceil(
            (Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : windowMs) / 1000
          )
        );

    return {
      status: allowed ? "enforced_allowed" : "enforced_blocked",
      enforced: true,
      allowed,
      limit: maxRequests,
      remaining,
      retryAfterSeconds,
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");
    logError("[early-access] Upstash rate-limit request error", {
      reason: isTimeout ? "timeout" : "network_error",
    });
    return {
      status: "failed_open_unavailable",
      enforced: false,
      allowed: true,
      limit: maxRequests,
      remaining: maxRequests,
      retryAfterSeconds: 0,
    };
  } finally {
    clearTimeout(timer);
  }
}
