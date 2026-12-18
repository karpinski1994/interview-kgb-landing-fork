/**
 * Live Founding Beta Wishlist capacity lookup against Brevo (list ID 3) and
 * atomic pending-confirmation reservation coordination via Upstash Redis.
 *
 * Availability formula:
 *   occupiedSpots  = confirmedSubscribers + activePendingReservations
 *   remainingSpots = Math.max(0, 50 - occupiedSpots)
 *   soldOut        = remainingSpots === 0
 *
 * Key guarantees:
 *   1. Confirmed members come exclusively from Brevo Free Founding Beta list
 *      (`BREVO_WISHLIST_LIST_ID`, ID 3) via `GET /v3/contacts/lists/{id}/contacts`,
 *      filtering out `emailBlacklisted === true` and `listUnsubscribed`.
 *      Paid Early Access contacts (list ID 4) are never counted here.
 *   2. Pending double-opt-in reservations are stored in an Upstash Redis ZSET
 *      as SHA-256 hashes of normalized emails (no PII) with expiration scores.
 *   3. Every availability read and reservation claim prunes both expired holds
 *      AND any hash already confirmed in Brevo list 3, preventing double
 *      counting after confirmation.
 *   4. Reservation TTL defaults to 24 hours (configurable via
 *      `BETA_RESERVATION_TTL_MS`). Note: Brevo's DOI confirmation links remain
 *      valid for 30 days and cannot be programmatically revoked via API.
 */
import { createHash } from "node:crypto";
import { parseUpstashConfig } from "./rate-limit.ts";

export const FOUNDING_BETA_CAPACITY = 50;
export const BREVO_LIST_CONTACTS_PAGE_LIMIT = 500;
export const MAX_LIST_PAGES = 10;
export const DEFAULT_SPOTS_TIMEOUT_MS = 8_000;
export const DEFAULT_PENDING_HOLD_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DEFAULT_PENDING_HOLD_TIMEOUT_MS = 3_000;
export const PENDING_RESERVATIONS_REDIS_KEY = "beta:pending-doi-spots";

const BREVO_CONTACTS_LISTS_BASE_URL = "https://api.brevo.com/v3/contacts/lists";

/**
 * Atomically prunes expired pending reservations AND removes any email hash
 * that is already confirmed in Brevo list 3, then returns the active pending
 * reservation count.
 *
 * KEYS[1] = pending ZSET key
 * ARGV[1] = current timestamp (ms)
 * ARGV[2..n] = SHA-256 hashes of currently confirmed Brevo list 3 emails
 */
const SYNC_PENDING_SLOTS_LUA = [
  "local key = KEYS[1]",
  "local now = tonumber(ARGV[1])",
  "redis.call('ZREMRANGEBYSCORE', key, '-inf', now)",
  "for i = 2, #ARGV do",
  "  redis.call('ZREM', key, ARGV[i])",
  "end",
  "return redis.call('ZCARD', key)",
].join("\n");

/**
 * Atomically prunes expired and confirmed reservations, verifies remaining
 * capacity against `confirmed + pending < capacity`, and claims (or refreshes)
 * a reservation for `member`.
 *
 * KEYS[1] = pending ZSET key
 * ARGV[1] = now (ms)
 * ARGV[2] = expiresAt (ms)
 * ARGV[3] = confirmedCount
 * ARGV[4] = capacity
 * ARGV[5] = candidate email SHA-256 hash
 * ARGV[6] = key TTL (ms)
 * ARGV[7..n] = SHA-256 hashes of currently confirmed Brevo list 3 emails
 */
const CLAIM_PENDING_SLOT_LUA = [
  "local key = KEYS[1]",
  "local now = tonumber(ARGV[1])",
  "local expiresAt = tonumber(ARGV[2])",
  "local confirmed = tonumber(ARGV[3])",
  "local capacity = tonumber(ARGV[4])",
  "local member = ARGV[5]",
  "local keyTtl = tonumber(ARGV[6])",
  "redis.call('ZREMRANGEBYSCORE', key, '-inf', now)",
  "for i = 7, #ARGV do",
  "  redis.call('ZREM', key, ARGV[i])",
  "end",
  "if confirmed >= capacity then",
  "  return {0, 'sold_out', 0}",
  "end",
  "local existing = redis.call('ZSCORE', key, member)",
  "if existing then",
  "  redis.call('ZADD', key, expiresAt, member)",
  "  redis.call('PEXPIRE', key, keyTtl)",
  "  return {1, 'refreshed', redis.call('ZCARD', key)}",
  "end",
  "local pendingCount = redis.call('ZCARD', key)",
  "if (confirmed + pendingCount) >= capacity then",
  "  return {0, 'sold_out', pendingCount}",
  "end",
  "redis.call('ZADD', key, expiresAt, member)",
  "redis.call('PEXPIRE', key, keyTtl)",
  "return {1, 'claimed', pendingCount + 1}",
].join("\n");

export interface BetaSpotsSnapshot {
  capacity: number;
  confirmedSubscribers: number;
  pendingReservations: number;
  remainingSpots: number;
  soldOut: boolean;
}

export interface BetaSpotsInternalSnapshot extends BetaSpotsSnapshot {
  confirmedEmailHashes: string[];
}

export type BetaSpotsResult =
  | { ok: true; data: BetaSpotsSnapshot; confirmedEmailHashes: string[] }
  | {
      ok: false;
      reason: "config_error" | "upstream_error" | "timeout";
    };

export interface FetchBetaSpotsOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  capacity?: number;
  pageLimit?: number;
  nowMs?: number;
  key?: string;
  logError?: (message: string, meta?: Record<string, unknown>) => void;
}

export type PendingSpotClaimResult =
  | { status: "claimed" | "refreshed" | "skipped" }
  | { status: "sold_out" };

export interface ClaimPendingSpotOptions {
  normalizedEmail: string;
  confirmedSubscribers: number;
  confirmedEmailHashes?: string[];
  capacity?: number;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  holdTtlMs?: number;
  timeoutMs?: number;
  nowMs?: number;
  key?: string;
  logError?: (message: string, meta?: Record<string, unknown>) => void;
}

export interface ReleasePendingSpotOptions {
  normalizedEmail: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  key?: string;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePositiveInt(raw: string | undefined): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function hashEmailForReservation(normalizedEmail: string): string {
  return createHash("sha256")
    .update(normalizedEmail.trim().toLowerCase())
    .digest("hex")
    .slice(0, 32);
}

export function resolveReservationTtlMs(
  env: Record<string, string | undefined> = process.env
): number {
  const parsed = parsePositiveInt(env.BETA_RESERVATION_TTL_MS);
  if (parsed === null) return DEFAULT_PENDING_HOLD_TTL_MS;
  // Clamp between 1 minute and 30 days (Brevo's maximum DOI link lifetime).
  const minMs = 60_000;
  const maxMs = 30 * 24 * 60 * 60 * 1000;
  return Math.min(maxMs, Math.max(minMs, parsed));
}

export function isActiveConfirmedListSubscriber(
  contact: unknown,
  wishlistListId: number
): boolean {
  if (!isPlainRecord(contact)) return false;

  if (contact.emailBlacklisted === true) {
    return false;
  }

  if (
    Array.isArray(contact.listUnsubscribed) &&
    contact.listUnsubscribed.includes(wishlistListId)
  ) {
    return false;
  }

  if (
    Array.isArray(contact.listIds) &&
    !contact.listIds.includes(wishlistListId)
  ) {
    return false;
  }

  return true;
}

function getContactDedupeKey(
  contact: Record<string, unknown>,
  fallbackIndex: number
): string {
  if (typeof contact.id === "number" && Number.isFinite(contact.id)) {
    return `id:${contact.id}`;
  }
  if (typeof contact.email === "string" && contact.email.trim().length > 0) {
    return `email:${contact.email.trim().toLowerCase()}`;
  }
  return `idx:${fallbackIndex}`;
}

export function calculateRemainingSpots(
  confirmedSubscribers: number,
  capacity: number = FOUNDING_BETA_CAPACITY,
  pendingReservations: number = 0
): BetaSpotsSnapshot {
  const safeCapacity = Math.max(0, Math.floor(capacity));
  const safeConfirmed = Math.max(0, Math.floor(confirmedSubscribers));
  const safePending = Math.max(0, Math.floor(pendingReservations));
  const remainingSpots = Math.max(0, safeCapacity - safeConfirmed - safePending);
  return {
    capacity: safeCapacity,
    confirmedSubscribers: safeConfirmed,
    pendingReservations: safePending,
    remainingSpots,
    soldOut: remainingSpots === 0,
  };
}

async function readPendingReservationsCount({
  confirmedEmailHashes,
  env,
  fetchImpl,
  nowMs,
  timeoutMs = DEFAULT_PENDING_HOLD_TIMEOUT_MS,
  key = PENDING_RESERVATIONS_REDIS_KEY,
  logError,
}: {
  confirmedEmailHashes: string[];
  env: Record<string, string | undefined>;
  fetchImpl: typeof fetch;
  nowMs: number;
  timeoutMs?: number;
  key?: string;
  logError: (message: string, meta?: Record<string, unknown>) => void;
}): Promise<number> {
  const upstash = parseUpstashConfig(env);
  if (upstash.status !== "configured") {
    return 0;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(upstash.config.restUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${upstash.config.restToken}`,
      },
      body: JSON.stringify([
        "EVAL",
        SYNC_PENDING_SLOTS_LUA,
        "1",
        key,
        String(nowMs),
        ...confirmedEmailHashes,
      ]),
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      logError("[early-access-spots] Pending reservation count read failed", {
        status: response.status,
      });
      return 0;
    }

    const payload = (await response.json()) as unknown;
    const rawCount =
      isPlainRecord(payload) && typeof payload.result === "number"
        ? payload.result
        : Number.NaN;

    return Number.isFinite(rawCount) && rawCount >= 0 ? rawCount : 0;
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");
    logError("[early-access-spots] Pending reservation count read error", {
      reason: isTimeout ? "timeout" : "network_error",
    });
    return 0;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBetaSpots({
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_SPOTS_TIMEOUT_MS,
  capacity = FOUNDING_BETA_CAPACITY,
  pageLimit = BREVO_LIST_CONTACTS_PAGE_LIMIT,
  nowMs = Date.now(),
  key = PENDING_RESERVATIONS_REDIS_KEY,
  logError = (message, meta) => console.error(message, meta ?? ""),
}: FetchBetaSpotsOptions = {}): Promise<BetaSpotsResult> {
  const apiKey =
    typeof env.BREVO_API_KEY === "string" ? env.BREVO_API_KEY.trim() : "";
  const wishlistListId = parsePositiveInt(env.BREVO_WISHLIST_LIST_ID);

  if (!apiKey || wishlistListId === null) {
    const invalidVars: string[] = [];
    if (!apiKey) invalidVars.push("BREVO_API_KEY");
    if (wishlistListId === null) invalidVars.push("BREVO_WISHLIST_LIST_ID");
    logError("[early-access-spots] Missing or invalid Brevo configuration", {
      invalidVars,
    });
    return { ok: false, reason: "config_error" };
  }

  const seenActiveContacts = new Set<string>();
  const confirmedHashes = new Set<string>();
  let offset = 0;

  for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
    const url = `${BREVO_CONTACTS_LISTS_BASE_URL}/${wishlistListId}/contacts?limit=${pageLimit}&offset=${offset}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "api-key": apiKey,
        },
        cache: "no-store",
        signal: controller.signal,
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "TimeoutError");
      logError("[early-access-spots] Brevo list contacts fetch failed", {
        reason: isTimeout ? "timeout" : "network_error",
      });
      return { ok: false, reason: isTimeout ? "timeout" : "upstream_error" };
    } finally {
      clearTimeout(timer);
    }

    if (response.status !== 200) {
      logError("[early-access-spots] Brevo list contacts returned non-200", {
        status: response.status,
      });
      return { ok: false, reason: "upstream_error" };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      logError("[early-access-spots] Brevo list contacts returned invalid JSON");
      return { ok: false, reason: "upstream_error" };
    }

    if (!isPlainRecord(payload) || !Array.isArray(payload.contacts)) {
      logError(
        "[early-access-spots] Brevo list contacts returned unexpected payload"
      );
      return { ok: false, reason: "upstream_error" };
    }

    const contacts = payload.contacts;
    for (let i = 0; i < contacts.length; i += 1) {
      const item = contacts[i];
      if (isActiveConfirmedListSubscriber(item, wishlistListId)) {
        const record = item as Record<string, unknown>;
        seenActiveContacts.add(getContactDedupeKey(record, offset + i));
        if (typeof record.email === "string" && record.email.trim().length > 0) {
          confirmedHashes.add(hashEmailForReservation(record.email));
        }
      }
    }

    // Stop early once confirmed capacity is reached — remainingSpots is 0.
    if (seenActiveContacts.size >= capacity) {
      break;
    }

    const totalCount =
      typeof payload.count === "number" && Number.isFinite(payload.count)
        ? payload.count
        : contacts.length;

    offset += contacts.length;
    if (contacts.length < pageLimit || offset >= totalCount) {
      break;
    }
  }

  const confirmedEmailHashes = Array.from(confirmedHashes);
  const pendingReservations =
    seenActiveContacts.size >= capacity
      ? 0
      : await readPendingReservationsCount({
          confirmedEmailHashes,
          env,
          fetchImpl,
          nowMs,
          key,
          logError,
        });

  return {
    ok: true,
    data: calculateRemainingSpots(
      seenActiveContacts.size,
      capacity,
      pendingReservations
    ),
    confirmedEmailHashes,
  };
}

/**
 * Atomically claims a pending DOI reservation slot in Upstash Redis (when
 * configured), pruning expired holds and confirmed Brevo hashes in the same
 * Lua transaction so confirmed users are never double-counted and concurrent
 * signups cannot exceed the 50-spot Founding Beta limit.
 */
export async function claimPendingBetaSpot({
  normalizedEmail,
  confirmedSubscribers,
  confirmedEmailHashes = [],
  capacity = FOUNDING_BETA_CAPACITY,
  env = process.env,
  fetchImpl = fetch,
  holdTtlMs,
  timeoutMs = DEFAULT_PENDING_HOLD_TIMEOUT_MS,
  nowMs = Date.now(),
  key = PENDING_RESERVATIONS_REDIS_KEY,
  logError = (message, meta) => console.error(message, meta ?? ""),
}: ClaimPendingSpotOptions): Promise<PendingSpotClaimResult> {
  if (confirmedSubscribers >= capacity) {
    return { status: "sold_out" };
  }

  const upstash = parseUpstashConfig(env);
  if (upstash.status !== "configured") {
    return { status: "skipped" };
  }

  const effectiveHoldTtlMs = holdTtlMs ?? resolveReservationTtlMs(env);
  const emailHash = hashEmailForReservation(normalizedEmail);
  const expiresAt = nowMs + effectiveHoldTtlMs;
  const keyTtl = effectiveHoldTtlMs + 60_000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(upstash.config.restUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${upstash.config.restToken}`,
      },
      body: JSON.stringify([
        "EVAL",
        CLAIM_PENDING_SLOT_LUA,
        "1",
        key,
        String(nowMs),
        String(expiresAt),
        String(confirmedSubscribers),
        String(capacity),
        emailHash,
        String(keyTtl),
        ...confirmedEmailHashes,
      ]),
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      logError("[early-access-spots] Pending spot reservation failed", {
        status: response.status,
      });
      return { status: "skipped" };
    }

    const payload = (await response.json()) as unknown;
    const rawResult =
      isPlainRecord(payload) && Array.isArray(payload.result)
        ? payload.result
        : null;

    const allowedFlag = rawResult ? Number(rawResult[0]) : Number.NaN;
    const reason = rawResult ? String(rawResult[1]) : "";

    if (allowedFlag === 1) {
      return { status: reason === "refreshed" ? "refreshed" : "claimed" };
    }
    if (reason === "sold_out") {
      return { status: "sold_out" };
    }

    return { status: "skipped" };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");
    logError("[early-access-spots] Pending spot reservation error", {
      reason: isTimeout ? "timeout" : "network_error",
    });
    return { status: "skipped" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Releases a newly claimed pending reservation if the subsequent Brevo DOI
 * request fails, preventing failed upstream calls from leaking a held spot.
 */
export async function releasePendingBetaSpot({
  normalizedEmail,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_PENDING_HOLD_TIMEOUT_MS,
  key = PENDING_RESERVATIONS_REDIS_KEY,
}: ReleasePendingSpotOptions): Promise<void> {
  const upstash = parseUpstashConfig(env);
  if (upstash.status !== "configured") return;

  const emailHash = hashEmailForReservation(normalizedEmail);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetchImpl(upstash.config.restUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${upstash.config.restToken}`,
      },
      body: JSON.stringify(["ZREM", key, emailHash]),
      cache: "no-store",
      signal: controller.signal,
    });
  } catch {
    // Best-effort rollback; reservation will still expire cleanly via TTL.
  } finally {
    clearTimeout(timer);
  }
}
