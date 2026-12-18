import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ALREADY_CONFIRMED_MESSAGE,
  BETA_SOLD_OUT_MESSAGE,
  BREVO_CONTACTS_BASE_URL,
  BREVO_DOI_ENDPOINT,
  CONFIRMATION_SUCCESS_MESSAGE,
  DUPLICATE_CONTACT_MESSAGE,
  MAX_REQUEST_BODY_BYTES,
  UNSUBSCRIBED_CONTACT_MESSAGE,
  handleEarlyAccessSubmission,
  isValidEmail,
  normalizeEmail,
  parseBrevoConfig,
  parsePositiveInteger,
  readBoundedJsonBody,
} from "./brevo-doi.ts";

const VALID_ENV: Record<string, string | undefined> = {
  BREVO_API_KEY: "xkeysib-test-secret-key",
  BREVO_WISHLIST_LIST_ID: "3",
  BREVO_DOI_TEMPLATE_ID: "42",
  BREVO_SUCCESS_URL: "https://interviewkgb.com/confirmation-success",
};

function makeNotFoundLookupResponse(): Response {
  return new Response(
    JSON.stringify({ code: "document_not_found", message: "Contact does not exist" }),
    { status: 404, headers: { "Content-Type": "application/json" } }
  );
}

function makeListContactsResponse(activeCount: number, listId = 3): Response {
  const contacts = Array.from({ length: activeCount }, (_, idx) => ({
    id: idx + 1,
    email: `member${idx + 1}@example.com`,
    emailBlacklisted: false,
    listIds: [listId],
    listUnsubscribed: [],
  }));
  return new Response(
    JSON.stringify({ count: contacts.length, contacts }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function isListContactsUrl(url: string): boolean {
  return url.includes("/v3/contacts/lists/") && url.includes("/contacts");
}

describe("email & config validation helpers", () => {
  it("normalizes email by trimming whitespace and lowercasing", () => {
    assert.equal(
      normalizeEmail("  Jane.Doe+Beta@Example.COM \n"),
      "jane.doe+beta@example.com"
    );
  });

  it("validates well-formed and malformed email addresses", () => {
    assert.equal(isValidEmail("engineer@company.io"), true);
    assert.equal(isValidEmail("  USER@Sub.Domain.DEV "), true);
    assert.equal(isValidEmail(""), false);
    assert.equal(isValidEmail("   "), false);
    assert.equal(isValidEmail("not-an-email"), false);
    assert.equal(isValidEmail("missing-domain@"), false);
    assert.equal(isValidEmail("missing-tld@localhost"), false);
    assert.equal(isValidEmail("has space@example.com"), false);
  });

  it("parses strict positive integers only", () => {
    assert.equal(parsePositiveInteger("3"), 3);
    assert.equal(parsePositiveInteger(" 42 "), 42);
    assert.equal(parsePositiveInteger("0"), null);
    assert.equal(parsePositiveInteger("-5"), null);
    assert.equal(parsePositiveInteger("3.14"), null);
    assert.equal(parsePositiveInteger("3abc"), null);
    assert.equal(parsePositiveInteger(undefined), null);
  });

  it("rejects missing or invalid Brevo environment variables", () => {
    const missing = parseBrevoConfig({});
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.deepEqual(missing.invalidVars, [
        "BREVO_API_KEY",
        "BREVO_WISHLIST_LIST_ID",
        "BREVO_DOI_TEMPLATE_ID",
        "BREVO_SUCCESS_URL",
      ]);
    }

    const badUrl = parseBrevoConfig({
      ...VALID_ENV,
      BREVO_SUCCESS_URL: "javascript:alert(1)",
    });
    assert.equal(badUrl.ok, false);
    if (!badUrl.ok) {
      assert.deepEqual(badUrl.invalidVars, ["BREVO_SUCCESS_URL"]);
    }
  });
});

describe("readBoundedJsonBody", () => {
  it("accepts valid JSON payloads within the byte ceiling", async () => {
    const request = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", website: "" }),
    });

    const parsed = await readBoundedJsonBody(request, MAX_REQUEST_BODY_BYTES);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.deepEqual(parsed.body, { email: "user@example.com", website: "" });
    }
  });

  it("rejects oversized Content-Length before reading or parsing", async () => {
    const request = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(MAX_REQUEST_BODY_BYTES + 1),
      },
      body: JSON.stringify({ email: "user@example.com" }),
    });

    const parsed = await readBoundedJsonBody(request, MAX_REQUEST_BODY_BYTES);
    assert.equal(parsed.ok, false);
    if (!parsed.ok) {
      assert.equal(parsed.status, 413);
    }
  });

  it("rejects oversized streamed payloads even without Content-Length", async () => {
    const oversizedPayload = JSON.stringify({
      email: "user@example.com",
      padding: "x".repeat(MAX_REQUEST_BODY_BYTES + 256),
    });

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const bytes = new TextEncoder().encode(oversizedPayload);
        controller.enqueue(bytes.slice(0, 1024));
        controller.enqueue(bytes.slice(1024));
        controller.close();
      },
    });

    const request = new Request("http://localhost/api/early-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit);

    const parsed = await readBoundedJsonBody(request, MAX_REQUEST_BODY_BYTES);
    assert.equal(parsed.ok, false);
    if (!parsed.ok) {
      assert.equal(parsed.status, 413);
    }
  });

  it("rejects empty and malformed JSON payloads with 400", async () => {
    for (const raw of ["", "   ", "{bad json", "{\"email\":"]) {
      const request = new Request("http://localhost/api/early-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw,
      });

      const parsed = await readBoundedJsonBody(request, MAX_REQUEST_BODY_BYTES);
      assert.equal(parsed.ok, false);
      if (!parsed.ok) {
        assert.equal(parsed.status, 400);
        assert.equal(parsed.error, "Invalid request body.");
      }
    }
  });
});

describe("handleEarlyAccessSubmission", () => {
  it("looks up contact, checks live capacity, and submits normalized email to Brevo DOI endpoint (201)", async () => {
    const calls: Array<{ url: string; method?: string; init?: RequestInit }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, init });
      if (isListContactsUrl(url)) {
        return makeListContactsResponse(12);
      }
      if (init?.method === "GET") {
        return makeNotFoundLookupResponse();
      }
      return new Response(JSON.stringify({}), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "  Founder@InterviewKGB.com  ", website: "" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(result.status, 201);
    assert.deepEqual(result.body, {
      ok: true,
      state: "confirmation_sent",
      message: CONFIRMATION_SUCCESS_MESSAGE,
      email: "founder@interviewkgb.com",
    });

    assert.equal(calls.length, 3);
    assert.equal(
      calls[0]?.url,
      `${BREVO_CONTACTS_BASE_URL}/${encodeURIComponent("founder@interviewkgb.com")}?identifierType=email_id`
    );
    assert.equal(calls[0]?.method, "GET");

    assert.equal(
      calls[1]?.url,
      "https://api.brevo.com/v3/contacts/lists/3/contacts?limit=500&offset=0"
    );
    assert.equal(calls[1]?.method, "GET");

    assert.equal(calls[2]?.url, BREVO_DOI_ENDPOINT);
    assert.equal(calls[2]?.method, "POST");
    assert.deepEqual(calls[2]?.init?.headers, {
      "Content-Type": "application/json",
      Accept: "application/json",
      "api-key": "xkeysib-test-secret-key",
    });
    assert.deepEqual(JSON.parse(String(calls[2]?.init?.body)), {
      email: "founder@interviewkgb.com",
      includeListIds: [3],
      redirectionUrl: "https://interviewkgb.com/confirmation-success",
      templateId: 42,
    });
  });

  it("blocks new signups with 409 soldOut when all 50 confirmed beta spots are full", async () => {
    let doiCalled = false;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (isListContactsUrl(url)) {
        return makeListContactsResponse(50);
      }
      if (init?.method === "GET") {
        return makeNotFoundLookupResponse();
      }
      doiCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "waitlist51@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(doiCalled, false);
    assert.equal(result.status, 409);
    assert.deepEqual(result.body, {
      error: BETA_SOLD_OUT_MESSAGE,
      soldOut: true,
    });
  });

  it("blocks concurrent oversubscription bursts with 409 soldOut when Upstash pending reservations fill remaining capacity", async () => {
    let doiCalled = false;
    const envWithUpstash: Record<string, string | undefined> = {
      ...VALID_ENV,
      UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "upstash-test-token",
    };

    let redisCalls = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.startsWith("https://example-redis.upstash.io")) {
        redisCalls += 1;
        // 1st call: sync pending count (1 pending); 2nd call: claim Lua returns sold_out
        if (redisCalls === 1) {
          return new Response(JSON.stringify({ result: 1 }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ result: [0, "sold_out", 1] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (isListContactsUrl(url)) {
        return makeListContactsResponse(49);
      }
      if (init?.method === "GET") {
        return makeNotFoundLookupResponse();
      }
      doiCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "race@example.com" },
      env: envWithUpstash,
      fetchImpl: mockFetch,
    });

    assert.equal(doiCalled, false);
    assert.equal(result.status, 409);
    assert.deepEqual(result.body, {
      error: BETA_SOLD_OUT_MESSAGE,
      soldOut: true,
    });
  });

  it("releases newly claimed pending reservation if Brevo DOI call fails", async () => {
    const redisCommands: string[][] = [];
    const envWithUpstash: Record<string, string | undefined> = {
      ...VALID_ENV,
      UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "upstash-test-token",
    };

    let redisCall = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.startsWith("https://example-redis.upstash.io")) {
        redisCall += 1;
        redisCommands.push(JSON.parse(String(init?.body)) as string[]);
        if (redisCall === 1) {
          return new Response(JSON.stringify({ result: 0 }), { status: 200 });
        }
        if (redisCall === 2) {
          return new Response(JSON.stringify({ result: [1, "claimed", 1] }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ result: 1 }), { status: 200 });
      }
      if (isListContactsUrl(url)) return makeListContactsResponse(10);
      if (init?.method === "GET") return makeNotFoundLookupResponse();
      return new Response(JSON.stringify({ code: "internal_error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "rollback@example.com" },
      env: envWithUpstash,
      fetchImpl: mockFetch,
      logError: () => undefined,
    });

    assert.equal(result.status, 502);
    assert.equal(redisCommands[2]?.[0], "ZREM");
  });

  it("fails closed with 503 if Brevo capacity lookup fails instead of bypassing the 50-spot limit", async () => {
    let doiCalled = false;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (isListContactsUrl(url)) {
        return new Response("Service error", { status: 500 });
      }
      if (init?.method === "GET") {
        return makeNotFoundLookupResponse();
      }
      doiCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "user@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
      logError: () => undefined,
    });

    assert.equal(doiCalled, false);
    assert.equal(result.status, 503);
    assert.ok("error" in result.body);
  });

  it("handles awaiting-confirmation resubmission (404 lookup + 204 DOI response)", async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      if (isListContactsUrl(String(input))) return makeListContactsResponse(5);
      if (init?.method === "GET") return makeNotFoundLookupResponse();
      return new Response(null, { status: 204 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "pending@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(result.status, 201);
    assert.deepEqual(result.body, {
      ok: true,
      state: "confirmation_sent",
      message: CONFIRMATION_SUCCESS_MESSAGE,
      email: "pending@example.com",
    });
  });

  it("detects already-confirmed Wishlist contacts and does not claim a confirmation email was sent", async () => {
    let doiCalled = false;
    const mockFetch: typeof fetch = async (_input, init) => {
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "confirmed@example.com",
            emailBlacklisted: false,
            listIds: [3, 9],
            listUnsubscribed: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      doiCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "confirmed@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(doiCalled, false);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      ok: true,
      state: "already_confirmed",
      message: ALREADY_CONFIRMED_MESSAGE,
      email: "confirmed@example.com",
    });
    assert.equal(
      result.body.message.toLowerCase().includes("check your inbox"),
      false
    );
  });

  it("detects globally blocklisted contacts and does not call DOI or claim an email was sent", async () => {
    let doiCalled = false;
    const mockFetch: typeof fetch = async (_input, init) => {
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "unsub@example.com",
            emailBlacklisted: true,
            listIds: [],
            listUnsubscribed: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      doiCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "unsub@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(doiCalled, false);
    assert.equal(result.status, 409);
    assert.deepEqual(result.body, { error: UNSUBSCRIBED_CONTACT_MESSAGE });
  });

  it("detects contacts unsubscribed from the Wishlist list and blocks automated re-subscribe", async () => {
    let doiCalled = false;
    const mockFetch: typeof fetch = async (_input, init) => {
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "list-unsub@example.com",
            emailBlacklisted: false,
            listIds: [12],
            listUnsubscribed: [3],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      doiCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "list-unsub@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(doiCalled, false);
    assert.equal(result.status, 409);
    assert.deepEqual(result.body, { error: UNSUBSCRIBED_CONTACT_MESSAGE });
  });

  it("triggers DOI for an existing Brevo contact not yet on the Wishlist list", async () => {
    let doiCalled = false;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (isListContactsUrl(url)) return makeListContactsResponse(10);
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "otherlist@example.com",
            emailBlacklisted: false,
            listIds: [99],
            listUnsubscribed: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      doiCalled = true;
      return new Response(null, { status: 204 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "otherlist@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(doiCalled, true);
    assert.equal(result.status, 201);
    assert.deepEqual(result.body, {
      ok: true,
      state: "confirmation_sent",
      message: CONFIRMATION_SUCCESS_MESSAGE,
      email: "otherlist@example.com",
    });
  });

  it("rejects undocumented 2xx statuses (e.g. 200, 202) from Brevo DOI endpoint safely", async () => {
    for (const unexpectedStatus of [200, 202]) {
      const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];
      const mockFetch: typeof fetch = async (input, init) => {
        if (isListContactsUrl(String(input))) return makeListContactsResponse(2);
        if (init?.method === "GET") return makeNotFoundLookupResponse();
        return new Response(JSON.stringify({ unexpected: true }), {
          status: unexpectedStatus,
          headers: { "Content-Type": "application/json" },
        });
      };

      const result = await handleEarlyAccessSubmission({
        body: { email: "strict@example.com" },
        env: VALID_ENV,
        fetchImpl: mockFetch,
        logError: (message, meta) => logged.push({ message, meta }),
      });

      assert.equal(result.status, 502);
      assert.ok("error" in result.body);
      assert.equal(logged[0]?.meta?.status, unexpectedStatus);
      assert.equal(JSON.stringify(logged).includes("strict@example.com"), false);
    }
  });

  it("rejects invalid email addresses without calling Brevo", async () => {
    let called = false;
    const mockFetch: typeof fetch = async () => {
      called = true;
      return new Response(null, { status: 201 });
    };

    for (const invalidEmail of ["", "   ", "bad@", "@bad.com", "a@b", 123, null]) {
      const result = await handleEarlyAccessSubmission({
        body: { email: invalidEmail },
        env: VALID_ENV,
        fetchImpl: mockFetch,
      });

      assert.equal(result.status, 400);
      assert.ok("error" in result.body);
    }

    assert.equal(called, false);
  });

  it("rejects unexpected or malformed request bodies without calling Brevo", async () => {
    let called = false;
    const mockFetch: typeof fetch = async () => {
      called = true;
      return new Response(null, { status: 201 });
    };

    for (const badBody of [null, undefined, [], "email@example.com", 42, true]) {
      const result = await handleEarlyAccessSubmission({
        body: badBody,
        env: VALID_ENV,
        fetchImpl: mockFetch,
      });

      assert.equal(result.status, 400);
      assert.deepEqual(result.body, { error: "Invalid request body." });
    }

    assert.equal(called, false);
  });

  it("silently drops honeypot submissions without calling Brevo", async () => {
    let called = false;
    const mockFetch: typeof fetch = async () => {
      called = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "bot@spam.example", website: "https://spam.example" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      ok: true,
      state: "confirmation_sent",
      message: CONFIRMATION_SUCCESS_MESSAGE,
    });
    assert.equal(called, false);
  });

  it("fails safely when environment configuration is missing without leaking secrets", async () => {
    const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];
    let called = false;
    const mockFetch: typeof fetch = async () => {
      called = true;
      return new Response(null, { status: 201 });
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "user@example.com" },
      env: { BREVO_WISHLIST_LIST_ID: "3" },
      fetchImpl: mockFetch,
      logError: (message, meta) => logged.push({ message, meta }),
    });

    assert.equal(result.status, 503);
    assert.deepEqual(result.body, {
      error: "Signup is temporarily unavailable. Please try again later.",
    });
    assert.equal(called, false);
    assert.equal(logged.length, 1);
    assert.deepEqual(logged[0]?.meta?.invalidVars, [
      "BREVO_API_KEY",
      "BREVO_DOI_TEMPLATE_ID",
      "BREVO_SUCCESS_URL",
    ]);
    assert.equal(JSON.stringify(logged).includes("user@example.com"), false);
  });

  it("handles duplicate_parameter from DOI endpoint with 409 without claiming confirmation was sent", async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      if (isListContactsUrl(String(input))) return makeListContactsResponse(1);
      if (init?.method === "GET") return makeNotFoundLookupResponse();
      return new Response(
        JSON.stringify({
          code: "duplicate_parameter",
          message:
            "Unable to create contact, email is already associated with another Contact",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await handleEarlyAccessSubmission({
      body: { email: "existing@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(result.status, 409);
    assert.deepEqual(result.body, { error: DUPLICATE_CONTACT_MESSAGE });
    assert.equal(result.body.error.includes("duplicate_parameter"), false);
    assert.equal(result.body.error.toLowerCase().includes("check your inbox"), false);
  });

  it("handles Brevo API errors (401, 429, 500) safely and never logs PII or API keys", async () => {
    const cases: Array<{
      brevoStatus: number;
      brevoCode: string;
      expectedStatus: number;
    }> = [
      { brevoStatus: 401, brevoCode: "unauthorized", expectedStatus: 503 },
      { brevoStatus: 429, brevoCode: "too_many_requests", expectedStatus: 429 },
      { brevoStatus: 500, brevoCode: "internal_error", expectedStatus: 502 },
    ];

    for (const testCase of cases) {
      const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];
      const mockFetch: typeof fetch = async (input, init) => {
        if (isListContactsUrl(String(input))) return makeListContactsResponse(1);
        if (init?.method === "GET") return makeNotFoundLookupResponse();
        return new Response(
          JSON.stringify({
            code: testCase.brevoCode,
            message: "Internal secret upstream detail xkeysib-test-secret-key",
          }),
          {
            status: testCase.brevoStatus,
            headers: { "Content-Type": "application/json" },
          }
        );
      };

      const result = await handleEarlyAccessSubmission({
        body: { email: "private-user@example.com" },
        env: VALID_ENV,
        fetchImpl: mockFetch,
        logError: (message, meta) => logged.push({ message, meta }),
      });

      assert.equal(result.status, testCase.expectedStatus);
      assert.ok("error" in result.body);
      assert.equal(result.body.error.includes("xkeysib"), false);
      assert.equal(result.body.error.includes("Internal secret"), false);
      assert.equal(
        JSON.stringify(logged).includes("private-user@example.com"),
        false
      );
      assert.equal(JSON.stringify(logged).includes("xkeysib"), false);
    }
  });

  it("handles request timeouts safely with 504", async () => {
    const logged: Array<{ message: string; meta?: Record<string, unknown> }> = [];
    const mockFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abortError = new Error("The operation was aborted.");
          abortError.name = "AbortError";
          reject(abortError);
        });
      });

    const result = await handleEarlyAccessSubmission({
      body: { email: "slow@example.com" },
      env: VALID_ENV,
      fetchImpl: mockFetch,
      timeoutMs: 15,
      logError: (message, meta) => logged.push({ message, meta }),
    });

    assert.equal(result.status, 504);
    assert.ok("error" in result.body);
    assert.equal(logged[0]?.meta?.reason, "timeout");
    assert.equal(JSON.stringify(logged).includes("slow@example.com"), false);
  });
});
