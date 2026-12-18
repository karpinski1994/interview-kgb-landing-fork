import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  FOUNDING_BETA_CAPACITY,
  calculateRemainingSpots,
  claimPendingBetaSpot,
  fetchBetaSpots,
  hashEmailForReservation,
  isActiveConfirmedListSubscriber,
  releasePendingBetaSpot,
} from "./brevo-spots.ts";

const VALID_ENV: Record<string, string | undefined> = {
  BREVO_API_KEY: "xkeysib-test-spots-secret",
  BREVO_WISHLIST_LIST_ID: "3",
};

const UPSTASH_ENV: Record<string, string | undefined> = {
  ...VALID_ENV,
  UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "upstash-test-token",
};

describe("calculateRemainingSpots", () => {
  it("computes remaining spots accurately from confirmed + pending counts through sold out", () => {
    assert.deepEqual(calculateRemainingSpots(0), {
      capacity: 50,
      confirmedSubscribers: 0,
      pendingReservations: 0,
      remainingSpots: 50,
      soldOut: false,
    });
    assert.deepEqual(calculateRemainingSpots(1, 50, 2), {
      capacity: 50,
      confirmedSubscribers: 1,
      pendingReservations: 2,
      remainingSpots: 47,
      soldOut: false,
    });
    assert.deepEqual(calculateRemainingSpots(49, 50, 1), {
      capacity: 50,
      confirmedSubscribers: 49,
      pendingReservations: 1,
      remainingSpots: 0,
      soldOut: true,
    });
    assert.deepEqual(calculateRemainingSpots(50), {
      capacity: 50,
      confirmedSubscribers: 50,
      pendingReservations: 0,
      remainingSpots: 0,
      soldOut: true,
    });
    assert.deepEqual(calculateRemainingSpots(62), {
      capacity: 50,
      confirmedSubscribers: 62,
      pendingReservations: 0,
      remainingSpots: 0,
      soldOut: true,
    });
  });
});

describe("isActiveConfirmedListSubscriber", () => {
  it("counts only non-blacklisted, non-unsubscribed active members of list 3", () => {
    assert.equal(
      isActiveConfirmedListSubscriber(
        { id: 1, emailBlacklisted: false, listIds: [3], listUnsubscribed: [] },
        3
      ),
      true
    );
    assert.equal(
      isActiveConfirmedListSubscriber(
        { id: 2, emailBlacklisted: true, listIds: [3], listUnsubscribed: [] },
        3
      ),
      false
    );
    assert.equal(
      isActiveConfirmedListSubscriber(
        { id: 3, emailBlacklisted: false, listIds: [3], listUnsubscribed: [3] },
        3
      ),
      false
    );
    assert.equal(
      isActiveConfirmedListSubscriber(
        { id: 4, emailBlacklisted: false, listIds: [4], listUnsubscribed: [] },
        3
      ),
      false
    );
  });
});

describe("fetchBetaSpots", () => {
  it("counts active confirmed contacts, excludes blacklisted/unsubscribed, and dedupes confirmed hashes against Upstash pending holds", async () => {
    let capturedBrevoUrl = "";
    let capturedRedisArgs: string[] = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.startsWith("https://example-redis.upstash.io")) {
        capturedRedisArgs = JSON.parse(String(init?.body)) as string[];
        return new Response(JSON.stringify({ result: 3 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      capturedBrevoUrl = url;
      return new Response(
        JSON.stringify({
          count: 5,
          contacts: [
            { id: 1, email: "a@example.com", emailBlacklisted: false, listIds: [3], listUnsubscribed: [] },
            { id: 2, email: "b@example.com", emailBlacklisted: false, listIds: [3], listUnsubscribed: [] },
            { id: 3, email: "blocked@example.com", emailBlacklisted: true, listIds: [3], listUnsubscribed: [] },
            { id: 4, email: "unsub@example.com", emailBlacklisted: false, listIds: [3], listUnsubscribed: [3] },
            { id: 5, email: "paid@example.com", emailBlacklisted: false, listIds: [4], listUnsubscribed: [] },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await fetchBetaSpots({
      env: UPSTASH_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(
      capturedBrevoUrl,
      "https://api.brevo.com/v3/contacts/lists/3/contacts?limit=500&offset=0"
    );
    // Confirmed email hashes are passed to Redis Lua ZREM so confirmed users are never counted twice.
    assert.equal(
      capturedRedisArgs.includes(hashEmailForReservation("a@example.com")),
      true
    );
    assert.equal(
      capturedRedisArgs.includes(hashEmailForReservation("b@example.com")),
      true
    );
    assert.equal(JSON.stringify(capturedRedisArgs).includes("a@example.com"), false);

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.data, {
        capacity: FOUNDING_BETA_CAPACITY,
        confirmedSubscribers: 2,
        pendingReservations: 3,
        remainingSpots: 45,
        soldOut: false,
      });
    }
  });

  it("paginates, deduplicates, and reports SOLD OUT when active confirmed subscribers reach capacity", async () => {
    const requestedOffsets: string[] = [];

    const mockFetch: typeof fetch = async (input) => {
      const url = new URL(String(input));
      const offset = Number(url.searchParams.get("offset") ?? "0");
      requestedOffsets.push(String(offset));

      if (offset === 0) {
        return new Response(
          JSON.stringify({
            count: 5,
            contacts: [
              { id: 1, emailBlacklisted: false, listIds: [3] },
              { id: 2, emailBlacklisted: false, listIds: [3] },
              { id: 3, emailBlacklisted: true, listIds: [3] },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          count: 5,
          contacts: [
            { id: 2, emailBlacklisted: false, listIds: [3] },
            { id: 4, emailBlacklisted: false, listIds: [3] },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await fetchBetaSpots({
      env: VALID_ENV,
      fetchImpl: mockFetch,
      capacity: 3,
      pageLimit: 3,
    });

    assert.deepEqual(requestedOffsets, ["0", "3"]);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.data, {
        capacity: 3,
        confirmedSubscribers: 3,
        pendingReservations: 0,
        remainingSpots: 0,
        soldOut: true,
      });
    }
  });

  it("returns config_error cleanly without calling fetch when Brevo env vars are missing", async () => {
    let called = false;
    const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];

    const result = await fetchBetaSpots({
      env: {},
      fetchImpl: async () => {
        called = true;
        return new Response(null, { status: 200 });
      },
      logError: (message, meta) => logged.push({ message, meta }),
    });

    assert.equal(called, false);
    assert.deepEqual(result, { ok: false, reason: "config_error" });
    assert.deepEqual(logged[0]?.meta?.invalidVars, [
      "BREVO_API_KEY",
      "BREVO_WISHLIST_LIST_ID",
    ]);
  });

  it("returns upstream_error and timeout cleanly without leaking secrets", async () => {
    const errors: Array<{ message: string; meta?: Record<string, unknown> }> = [];
    const failResult = await fetchBetaSpots({
      env: VALID_ENV,
      fetchImpl: async () => new Response("Boom", { status: 500 }),
      logError: (message, meta) => errors.push({ message, meta }),
    });
    assert.deepEqual(failResult, { ok: false, reason: "upstream_error" });
    assert.equal(JSON.stringify(errors).includes("xkeysib"), false);

    const timeoutResult = await fetchBetaSpots({
      env: VALID_ENV,
      timeoutMs: 15,
      fetchImpl: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
      logError: () => undefined,
    });
    assert.deepEqual(timeoutResult, { ok: false, reason: "timeout" });
  });
});

describe("claimPendingBetaSpot & releasePendingBetaSpot", () => {
  it("claims, refreshes, rejects sold_out races, and releases hashed pending reservations cleanly", async () => {
    let capturedBody = "";
    const claimed = await claimPendingBetaSpot({
      normalizedEmail: "tester@example.com",
      confirmedSubscribers: 49,
      confirmedEmailHashes: [hashEmailForReservation("confirmed1@example.com")],
      capacity: 50,
      env: UPSTASH_ENV,
      fetchImpl: async (_input, init) => {
        capturedBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ result: [1, "claimed", 1] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    assert.deepEqual(claimed, { status: "claimed" });
    assert.equal(capturedBody.includes("tester@example.com"), false);
    assert.equal(
      capturedBody.includes(hashEmailForReservation("confirmed1@example.com")),
      true
    );

    const soldOutRace = await claimPendingBetaSpot({
      normalizedEmail: "second@example.com",
      confirmedSubscribers: 49,
      capacity: 50,
      env: UPSTASH_ENV,
      fetchImpl: async () =>
        new Response(JSON.stringify({ result: [0, "sold_out", 1] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    });
    assert.deepEqual(soldOutRace, { status: "sold_out" });

    let releasedCmd: string[] = [];
    await releasePendingBetaSpot({
      normalizedEmail: "tester@example.com",
      env: UPSTASH_ENV,
      fetchImpl: async (_input, init) => {
        releasedCmd = JSON.parse(String(init?.body)) as string[];
        return new Response(JSON.stringify({ result: 1 }), { status: 200 });
      },
    });
    assert.equal(releasedCmd[0], "ZREM");
    assert.equal(
      releasedCmd[2],
      hashEmailForReservation("tester@example.com")
    );
  });
});
