import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BREVO_CONTACTS_BASE_URL,
  BREVO_DOI_ENDPOINT,
  UNSUBSCRIBED_CONTACT_MESSAGE,
} from "./brevo-doi.ts";
import {
  BREVO_SMTP_EMAIL_ENDPOINT,
  DEFAULT_BREVO_SENDER_EMAIL,
  DEFAULT_BREVO_SENDER_NAME,
  PAID_ALREADY_CONFIRMED_MESSAGE,
  PAID_ALREADY_FREE_BETA_MESSAGE,
  PAID_SUBSCRIBED_SUCCESS_MESSAGE,
  WAVE_2_WELCOME_SUBJECT,
  WAVE_2_WELCOME_TEXT_CONTENT,
  handlePaidEarlyAccessSubmission,
  parsePaidEarlyAccessConfig,
} from "./paid-early-access.ts";

const VALID_PAID_ENV: Record<string, string | undefined> = {
  BREVO_API_KEY: "xkeysib-test-paid-secret",
  BREVO_WISHLIST_LIST_ID: "3",
  BREVO_PAID_EARLY_ACCESS_LIST_ID: "4",
  BREVO_SENDER_EMAIL: "hello@interviewkgb.com",
  BREVO_SENDER_NAME: "Interview KGB",
};

function makeNotFoundLookup(): Response {
  return new Response(
    JSON.stringify({ code: "document_not_found", message: "Contact not found" }),
    { status: 404, headers: { "Content-Type": "application/json" } }
  );
}

describe("parsePaidEarlyAccessConfig", () => {
  it("parses valid single opt-in config without requiring DOI template or redirect URL", () => {
    const result = parsePaidEarlyAccessConfig({
      BREVO_API_KEY: "xkeysib-test-paid-secret",
      BREVO_WISHLIST_LIST_ID: "3",
      BREVO_PAID_EARLY_ACCESS_LIST_ID: "4",
    });
    assert.deepEqual(result, {
      ok: true,
      config: {
        apiKey: "xkeysib-test-paid-secret",
        freeListId: 3,
        paidListId: 4,
        senderEmail: DEFAULT_BREVO_SENDER_EMAIL,
        senderName: DEFAULT_BREVO_SENDER_NAME,
      },
    });
  });

  it("uses configured BREVO_SENDER_EMAIL and BREVO_SENDER_NAME when set", () => {
    const result = parsePaidEarlyAccessConfig(VALID_PAID_ENV);
    assert.deepEqual(result, {
      ok: true,
      config: {
        apiKey: "xkeysib-test-paid-secret",
        freeListId: 3,
        paidListId: 4,
        senderEmail: "hello@interviewkgb.com",
        senderName: "Interview KGB",
      },
    });
  });

  it("rejects configuration if paid list ID matches free list ID or sender email is invalid", () => {
    const sameList = parsePaidEarlyAccessConfig({
      ...VALID_PAID_ENV,
      BREVO_PAID_EARLY_ACCESS_LIST_ID: "3",
    });
    assert.equal(sameList.ok, false);
    if (!sameList.ok) {
      assert.equal(sameList.reason, "paid_list_matches_free_list");
    }

    const badSender = parsePaidEarlyAccessConfig({
      ...VALID_PAID_ENV,
      BREVO_SENDER_EMAIL: "not-an-email",
    });
    assert.equal(badSender.ok, false);
    if (!badSender.ok) {
      assert.deepEqual(badSender.invalidVars, ["BREVO_SENDER_EMAIL"]);
    }
  });
});

describe("handlePaidEarlyAccessSubmission (Wave 2 single opt-in + welcome email)", () => {
  it("immediately adds new contact to Brevo List #4 via /v3/contacts and sends Patryk's plain-text welcome email via /v3/smtp/email", async () => {
    const calls: Array<{ url: string; method?: string; init?: RequestInit }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method, init });

      if (init?.method === "GET") {
        return makeNotFoundLookup();
      }
      if (url === BREVO_CONTACTS_BASE_URL) {
        return new Response(JSON.stringify({ id: 4042 }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === BREVO_SMTP_EMAIL_ENDPOINT) {
        return new Response(JSON.stringify({ messageId: "<msg-wave2@brevo>" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const result = await handlePaidEarlyAccessSubmission({
      body: { email: "  Wave2.Lead@Company.IO  ", website: "" },
      env: VALID_PAID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(result.status, 201);
    assert.deepEqual(result.body, {
      ok: true,
      state: "subscribed",
      message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
      email: "wave2.lead@company.io",
    });

    // Must never invoke Brevo's DOI endpoint for Wave 2
    assert.equal(
      calls.some((c) => c.url === BREVO_DOI_ENDPOINT),
      false
    );

    const createCall = calls.find(
      (c) => c.url === BREVO_CONTACTS_BASE_URL && c.method === "POST"
    );
    assert.ok(createCall);
    assert.deepEqual(JSON.parse(String(createCall?.init?.body)), {
      email: "wave2.lead@company.io",
      listIds: [4],
      updateEnabled: true,
    });

    const emailCall = calls.find(
      (c) => c.url === BREVO_SMTP_EMAIL_ENDPOINT && c.method === "POST"
    );
    assert.ok(emailCall);
    assert.deepEqual(JSON.parse(String(emailCall?.init?.body)), {
      sender: {
        name: "Interview KGB",
        email: "hello@interviewkgb.com",
      },
      replyTo: {
        name: "Interview KGB",
        email: "hello@interviewkgb.com",
      },
      to: [{ email: "wave2.lead@company.io" }],
      subject: WAVE_2_WELCOME_SUBJECT,
      textContent: WAVE_2_WELCOME_TEXT_CONTENT,
    });
  });

  it("handles existing Brevo contact not yet in List #4 (204 update) and sends welcome email", async () => {
    let emailSent = false;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "existing@example.com",
            emailBlacklisted: false,
            listIds: [99],
            listUnsubscribed: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url === BREVO_CONTACTS_BASE_URL) {
        return new Response(null, { status: 204 });
      }
      if (url === BREVO_SMTP_EMAIL_ENDPOINT) {
        emailSent = true;
        return new Response(JSON.stringify({ messageId: "<msg-204@brevo>" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const result = await handlePaidEarlyAccessSubmission({
      body: { email: "existing@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(result.status, 201);
    assert.equal(emailSent, true);
    assert.deepEqual(result.body, {
      ok: true,
      state: "subscribed",
      message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
      email: "existing@example.com",
    });
  });

  it("succeeds and logs gracefully when the welcome email fails after contact was added to List #4", async () => {
    const logs: Array<unknown> = [];

    // Case 1: Brevo SMTP API returns 500
    const res500 = await handlePaidEarlyAccessSubmission({
      body: { email: "welcome-fail@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (init?.method === "GET") return makeNotFoundLookup();
        if (url === BREVO_CONTACTS_BASE_URL) {
          return new Response(JSON.stringify({ id: 5001 }), { status: 201 });
        }
        return new Response(
          JSON.stringify({ code: "smtp_error", message: "SMTP unavailable" }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      },
      logError: (m, meta) => logs.push({ m, meta }),
    });

    assert.equal(res500.status, 201);
    assert.deepEqual(res500.body, {
      ok: true,
      state: "subscribed",
      message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
      email: "welcome-fail@example.com",
    });
    assert.equal(logs.length, 1);
    assert.equal(JSON.stringify(logs).includes("welcome-fail@example.com"), false);
    assert.equal(JSON.stringify(logs).includes("xkeysib"), false);

    // Case 2: Brevo SMTP API throws network error
    const networkLogs: Array<unknown> = [];
    const resNet = await handlePaidEarlyAccessSubmission({
      body: { email: "network-fail@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (init?.method === "GET") return makeNotFoundLookup();
        if (url === BREVO_CONTACTS_BASE_URL) {
          return new Response(JSON.stringify({ id: 5002 }), { status: 201 });
        }
        throw new Error("ECONNRESET");
      },
      logError: (m, meta) => networkLogs.push({ m, meta }),
    });

    assert.equal(resNet.status, 201);
    assert.deepEqual(resNet.body, {
      ok: true,
      state: "subscribed",
      message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
      email: "network-fail@example.com",
    });
    assert.equal(networkLogs.length, 1);
    assert.equal(
      JSON.stringify(networkLogs).includes("network-fail@example.com"),
      false
    );
  });

  it("handles already-subscribed Wave 2 contact gracefully without erroring or resending welcome email", async () => {
    let postCalled = false;
    const mockFetch: typeof fetch = async (_input, init) => {
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "paid-confirmed@example.com",
            emailBlacklisted: false,
            listIds: [4],
            listUnsubscribed: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      postCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handlePaidEarlyAccessSubmission({
      body: { email: "paid-confirmed@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(postCalled, false);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      ok: true,
      state: "already_confirmed",
      message: PAID_ALREADY_CONFIRMED_MESSAGE,
      email: "paid-confirmed@example.com",
    });
  });

  it("handles race-condition duplicate_parameter from POST /v3/contacts gracefully without erroring", async () => {
    let emailCalled = false;
    const result = await handlePaidEarlyAccessSubmission({
      body: { email: "race-dup@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (init?.method === "GET") return makeNotFoundLookup();
        if (url === BREVO_CONTACTS_BASE_URL) {
          return new Response(
            JSON.stringify({ code: "duplicate_parameter", message: "Duplicate" }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        emailCalled = true;
        return new Response(null, { status: 201 });
      },
    });

    assert.equal(emailCalled, false);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      ok: true,
      state: "already_confirmed",
      message: PAID_ALREADY_CONFIRMED_MESSAGE,
      email: "race-dup@example.com",
    });
  });

  it("preserves existing Wave 1 Free Founding Beta member untouched when submitting Wave 2 form", async () => {
    let postCalled = false;
    const mockFetch: typeof fetch = async (_input, init) => {
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            email: "free-member@example.com",
            emailBlacklisted: false,
            listIds: [3],
            listUnsubscribed: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      postCalled = true;
      return new Response(null, { status: 201 });
    };

    const result = await handlePaidEarlyAccessSubmission({
      body: { email: "free-member@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: mockFetch,
    });

    assert.equal(postCalled, false);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      ok: true,
      state: "already_free_beta",
      message: PAID_ALREADY_FREE_BETA_MESSAGE,
      email: "free-member@example.com",
    });
  });

  it("blocks unsubscribed contacts and handles honeypot, validation, and Brevo errors safely", async () => {
    // Honeypot
    let honeypotCalled = false;
    const hp = await handlePaidEarlyAccessSubmission({
      body: { email: "bot@spam.test", website: "https://bot.test" },
      env: VALID_PAID_ENV,
      fetchImpl: async () => {
        honeypotCalled = true;
        return new Response(null, { status: 201 });
      },
    });
    assert.equal(honeypotCalled, false);
    assert.equal(hp.status, 200);
    assert.deepEqual(hp.body, {
      ok: true,
      state: "subscribed",
      message: PAID_SUBSCRIBED_SUCCESS_MESSAGE,
    });

    // Invalid email
    const invalid = await handlePaidEarlyAccessSubmission({
      body: { email: "not-valid" },
      env: VALID_PAID_ENV,
      fetchImpl: async () => {
        throw new Error("Should not call fetch");
      },
    });
    assert.equal(invalid.status, 400);

    // Unsubscribed
    const unsub = await handlePaidEarlyAccessSubmission({
      body: { email: "unsub@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            emailBlacklisted: false,
            listIds: [],
            listUnsubscribed: [4],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        ),
    });
    assert.equal(unsub.status, 409);
    assert.deepEqual(unsub.body, { error: UNSUBSCRIBED_CONTACT_MESSAGE });

    // Upstream 500 on contact creation never exposes API key or PII
    const logs: Array<unknown> = [];
    const err = await handlePaidEarlyAccessSubmission({
      body: { email: "secret-user@example.com" },
      env: VALID_PAID_ENV,
      fetchImpl: async (_input, init) => {
        if (init?.method === "GET") return makeNotFoundLookup();
        return new Response(
          JSON.stringify({
            code: "internal_error",
            message: "Leaked xkeysib-test-paid-secret",
          }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      },
      logError: (m, meta) => logs.push({ m, meta }),
    });
    assert.equal(err.status, 502);
    assert.equal(JSON.stringify(err).includes("xkeysib"), false);
    assert.equal(JSON.stringify(logs).includes("secret-user@example.com"), false);
    assert.equal(JSON.stringify(logs).includes("xkeysib"), false);
  });
});
