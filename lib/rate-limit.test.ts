import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  checkEarlyAccessRateLimit,
  extractTrustedClientIp,
  hashClientIdentifier,
  parseUpstashConfig,
} from "./rate-limit.ts";

const VERCEL_UPSTASH_ENV: Record<string, string | undefined> = {
  VERCEL: "1",
  UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io/",
  UPSTASH_REDIS_REST_TOKEN: "upstash-test-token",
};

const NON_VERCEL_UPSTASH_ENV: Record<string, string | undefined> = {
  UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io/",
  UPSTASH_REDIS_REST_TOKEN: "upstash-test-token",
};

describe("Upstash configuration parsing", () => {
  it("accepts a valid HTTPS Upstash REST URL and token", () => {
    const result = parseUpstashConfig({
      UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io///",
      UPSTASH_REDIS_REST_TOKEN: "valid-token-123",
    });

    assert.deepEqual(result, {
      status: "configured",
      config: {
        restUrl: "https://example-redis.upstash.io",
        restToken: "valid-token-123",
      },
    });
  });

  it("returns missing when both Upstash variables are absent or blank", () => {
    assert.deepEqual(parseUpstashConfig({}), { status: "missing" });
    assert.deepEqual(
      parseUpstashConfig({
        UPSTASH_REDIS_REST_URL: "   ",
        UPSTASH_REDIS_REST_TOKEN: "",
      }),
      { status: "missing" }
    );
  });

  it("treats partial Upstash configuration as an invalid configuration error", () => {
    assert.deepEqual(
      parseUpstashConfig({
        UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      }),
      {
        status: "invalid",
        invalidVars: ["UPSTASH_REDIS_REST_TOKEN"],
        reason: "partial_config",
      }
    );

    assert.deepEqual(
      parseUpstashConfig({
        UPSTASH_REDIS_REST_TOKEN: "only-token-set",
      }),
      {
        status: "invalid",
        invalidVars: ["UPSTASH_REDIS_REST_URL"],
        reason: "partial_config",
      }
    );
  });

  it("rejects HTTP URLs for Upstash REST endpoint", () => {
    const result = parseUpstashConfig({
      UPSTASH_REDIS_REST_URL: "http://example-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "valid-token-123",
    });

    assert.deepEqual(result, {
      status: "invalid",
      invalidVars: ["UPSTASH_REDIS_REST_URL"],
      reason: "non_https_url",
    });
  });

  it("rejects malformed URLs, embedded URL credentials, and whitespace tokens", () => {
    assert.deepEqual(
      parseUpstashConfig({
        UPSTASH_REDIS_REST_URL: "not-a-valid-url",
        UPSTASH_REDIS_REST_TOKEN: "valid-token-123",
      }),
      {
        status: "invalid",
        invalidVars: ["UPSTASH_REDIS_REST_URL"],
        reason: "malformed_url",
      }
    );

    assert.deepEqual(
      parseUpstashConfig({
        UPSTASH_REDIS_REST_URL: "https://user:pass@example-redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "valid-token-123",
      }),
      {
        status: "invalid",
        invalidVars: ["UPSTASH_REDIS_REST_URL"],
        reason: "malformed_url",
      }
    );

    assert.deepEqual(
      parseUpstashConfig({
        UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "bad token with spaces",
      }),
      {
        status: "invalid",
        invalidVars: ["UPSTASH_REDIS_REST_TOKEN"],
        reason: "malformed_token",
      }
    );
  });
});

describe("trusted client IP extraction", () => {
  it("prefers x-vercel-forwarded-for on Vercel and ignores spoofed x-forwarded-for", () => {
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-vercel-forwarded-for": "203.0.113.42",
        "x-real-ip": "203.0.113.99",
      },
    });

    const ip = extractTrustedClientIp(req, { VERCEL: "1" });
    assert.equal(ip, "203.0.113.42");

    const hashed = hashClientIdentifier(ip);
    assert.equal(hashed.length, 32);
    assert.equal(hashed.includes("203.0.113.42"), false);
  });

  it("falls back to x-real-ip on Vercel and handles IPv6 and multi-hop x-vercel-forwarded-for", () => {
    const realIpReq = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-forwarded-for": "9.9.9.9",
        "x-real-ip": "203.0.113.55",
      },
    });
    assert.equal(extractTrustedClientIp(realIpReq, { VERCEL: "1" }), "203.0.113.55");

    const ipv6Req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-vercel-forwarded-for": "2001:db8::42",
      },
    });
    assert.equal(extractTrustedClientIp(ipv6Req, { VERCEL: "1" }), "2001:db8::42");

    const multiHopReq = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-vercel-forwarded-for": "1.1.1.1, 198.51.100.88",
      },
    });
    assert.equal(
      extractTrustedClientIp(multiHopReq, { VERCEL: "1" }),
      "198.51.100.88"
    );
  });

  it("never trusts x-forwarded-for alone, even on Vercel", () => {
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-forwarded-for": "198.51.100.25",
      },
    });

    assert.equal(extractTrustedClientIp(req, { VERCEL: "1" }), null);
  });

  it("never trusts spoofed IP headers outside Vercel (VERCEL !== 1)", () => {
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-real-ip": "203.0.113.10",
        "x-vercel-forwarded-for": "203.0.113.11",
        "x-forwarded-for": "203.0.113.12",
      },
    });

    assert.equal(extractTrustedClientIp(req, {}), null);
    assert.equal(extractTrustedClientIp(req, { VERCEL: "0" }), null);
  });

  it("rejects malformed or non-IP values in forwarding headers", () => {
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-real-ip": "not-an-ip; DROP TABLE",
        "x-vercel-forwarded-for": "spoofed-host.example",
      },
    });

    assert.equal(extractTrustedClientIp(req, { VERCEL: "1" }), null);
  });
});

describe("durable rate limiting (Upstash Redis REST)", () => {
  it("skips enforcement with explicit Vercel Firewall warning when both Upstash vars are absent", async () => {
    let called = false;
    const warnings: string[] = [];
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": "203.0.113.42" },
    });

    const result = await checkEarlyAccessRateLimit({
      request: req,
      env: { VERCEL: "1" },
      fetchImpl: async () => {
        called = true;
        return new Response(null, { status: 200 });
      },
      logWarn: (message) => warnings.push(message),
    });

    assert.equal(called, false);
    assert.equal(result.status, "skipped_unconfigured");
    assert.equal(result.enforced, false);
    assert.equal(result.allowed, true);
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0]?.includes("Vercel Firewall"), true);
  });

  it("reports config_error (and does not silently skip) on partial, HTTP, or malformed Upstash config without leaking credentials", async () => {
    const invalidEnvs: Array<Record<string, string | undefined>> = [
      {
        VERCEL: "1",
        UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      },
      {
        VERCEL: "1",
        UPSTASH_REDIS_REST_TOKEN: "secret-partial-token",
      },
      {
        VERCEL: "1",
        UPSTASH_REDIS_REST_URL: "http://example-redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "secret-http-token",
      },
      {
        VERCEL: "1",
        UPSTASH_REDIS_REST_URL: "://malformed-url",
        UPSTASH_REDIS_REST_TOKEN: "secret-malformed-token",
      },
    ];

    for (const env of invalidEnvs) {
      let called = false;
      const errors: Array<{ message: string; meta?: Record<string, unknown> }> = [];
      const req = new Request("http://localhost/api/early-access", {
        method: "POST",
        headers: { "x-vercel-forwarded-for": "203.0.113.42" },
      });

      const result = await checkEarlyAccessRateLimit({
        request: req,
        env,
        fetchImpl: async () => {
          called = true;
          return new Response(null, { status: 200 });
        },
        logError: (message, meta) => errors.push({ message, meta }),
      });

      assert.equal(called, false);
      assert.equal(result.status, "config_error");
      assert.equal(result.enforced, false);
      assert.equal(result.allowed, false);
      assert.equal(errors.length, 1);
      const serialized = JSON.stringify(errors);
      assert.equal(serialized.includes("secret-"), false);
      assert.equal(serialized.includes("example-redis.upstash.io"), false);
    }
  });

  it("skips Redis without using a shared 'unknown' key when IP information is missing", async () => {
    let called = false;
    const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
    });

    const result = await checkEarlyAccessRateLimit({
      request: req,
      env: VERCEL_UPSTASH_ENV,
      fetchImpl: async () => {
        called = true;
        return new Response(null, { status: 200 });
      },
      logError: (message, meta) => logged.push({ message, meta }),
    });

    assert.equal(called, false);
    assert.equal(result.status, "skipped_no_trusted_ip");
    assert.equal(result.enforced, false);
    assert.equal(result.allowed, true);
    assert.equal(logged.length, 1);
    assert.equal(logged[0]?.meta?.onVercel, true);
  });

  it("ignores spoofed headers outside Vercel and does not hit Redis with attacker-controlled keys", async () => {
    let called = false;
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-real-ip": "1.2.3.4",
        "x-vercel-forwarded-for": "5.6.7.8",
        "x-forwarded-for": "9.10.11.12",
      },
    });

    const result = await checkEarlyAccessRateLimit({
      request: req,
      env: NON_VERCEL_UPSTASH_ENV,
      fetchImpl: async () => {
        called = true;
        return new Response(null, { status: 200 });
      },
      logError: () => undefined,
    });

    assert.equal(called, false);
    assert.equal(result.status, "skipped_no_trusted_ip");
    assert.equal(result.enforced, false);
    assert.equal(result.allowed, true);
  });

  it("allows legitimate trusted Vercel traffic within window and never sends raw IP", async () => {
    let capturedBody = "";
    let capturedAuth = "";

    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "x-forwarded-for": "9.9.9.9",
        "x-vercel-forwarded-for": "198.51.100.25",
      },
    });

    const result = await checkEarlyAccessRateLimit({
      request: req,
      env: VERCEL_UPSTASH_ENV,
      maxRequests: 10,
      windowMs: 900_000,
      fetchImpl: async (_input, init) => {
        capturedBody = String(init?.body ?? "");
        capturedAuth =
          (init?.headers as Record<string, string>)?.Authorization ?? "";
        return new Response(JSON.stringify({ result: [3, 840_000] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    const expectedHash = hashClientIdentifier("198.51.100.25");
    const spoofedHash = hashClientIdentifier("9.9.9.9");

    assert.equal(capturedAuth, "Bearer upstash-test-token");
    assert.equal(capturedBody.includes("198.51.100.25"), false);
    assert.equal(capturedBody.includes(expectedHash), true);
    assert.equal(capturedBody.includes(spoofedHash), false);
    assert.equal(result.status, "enforced_allowed");
    assert.equal(result.enforced, true);
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 7);
    assert.equal(result.retryAfterSeconds, 0);
  });

  it("blocks trusted Vercel requests exceeding the limit with accurate Retry-After seconds", async () => {
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": "198.51.100.99" },
    });

    const result = await checkEarlyAccessRateLimit({
      request: req,
      env: VERCEL_UPSTASH_ENV,
      maxRequests: 10,
      windowMs: 900_000,
      fetchImpl: async () =>
        new Response(JSON.stringify({ result: [11, 125_400] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    });

    assert.equal(result.status, "enforced_blocked");
    assert.equal(result.enforced, true);
    assert.equal(result.allowed, false);
    assert.equal(result.remaining, 0);
    assert.equal(result.retryAfterSeconds, 126);
  });

  it("preserves fail-open on transient Upstash outages without leaking tokens or raw IPs", async () => {
    const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];
    const req = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: { "x-real-ip": "198.51.100.77" },
    });

    const result = await checkEarlyAccessRateLimit({
      request: req,
      env: VERCEL_UPSTASH_ENV,
      fetchImpl: async () => new Response("Internal error", { status: 500 }),
      logError: (message, meta) => logged.push({ message, meta }),
    });

    assert.equal(result.status, "failed_open_unavailable");
    assert.equal(result.enforced, false);
    assert.equal(result.allowed, true);
    assert.equal(logged.length, 1);
    assert.equal(JSON.stringify(logged).includes("198.51.100.77"), false);
    assert.equal(JSON.stringify(logged).includes("upstash-test-token"), false);
  });
});
