import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BREVO_SMTP_TEMPLATES_BASE_URL,
  DEFAULT_TEMPLATE_FILE,
  DEFAULT_TEMPLATE_NAME,
  DEFAULT_TEMPLATE_SUBJECT,
  DEFAULT_TEMPLATE_TAG,
  PAID_TEMPLATE_FILE,
  PAID_TEMPLATE_NAME,
  PAID_TEMPLATE_SUBJECT,
  REQUIRED_DOI_PLACEHOLDER,
  parseTemplateCliTarget,
  parseTemplateSyncConfig,
  syncBrevoDoiTemplate,
  validateTemplateHtml,
} from "./brevo-template-sync.ts";

const BASE_ENV: Record<string, string | undefined> = {
  BREVO_API_KEY: "xkeysib-test-template-secret",
  BREVO_SENDER_EMAIL: "hello@interviewkgb.com",
  BREVO_SENDER_NAME: "InterviewKGB",
};

const VALID_HTML =
  '<html><body><h1>Confirm your email address.</h1><a href="{{ params.DOIurl }}">CONFIRM MY EMAIL</a></body></html>';

describe("local DOI email template files", () => {
  it("free beta template exists, uses {{ params.DOIurl }}, and includes required copy", () => {
    const html = readFileSync(
      resolve(process.cwd(), DEFAULT_TEMPLATE_FILE),
      "utf8"
    );

    assert.deepEqual(validateTemplateHtml(html), { ok: true });
    assert.equal(html.includes('href="{{ params.DOIurl }}"'), true);
    assert.equal(html.includes("{{ doubleoptin }}"), false);
    assert.equal(html.includes("Confirm your email address."), true);
    assert.equal(
      html.includes("You requested early access to InterviewKGB."),
      true
    );
    assert.equal(html.includes("CONFIRM MY EMAIL"), true);
    assert.equal(
      html.includes("If you didn't request access, you can safely ignore this"),
      true
    );
  });

  it("paid early access template exists, uses {{ params.DOIurl }}, and includes Paid Early Access copy", () => {
    const html = readFileSync(
      resolve(process.cwd(), PAID_TEMPLATE_FILE),
      "utf8"
    );

    assert.deepEqual(validateTemplateHtml(html), { ok: true });
    assert.equal(html.includes('href="{{ params.DOIurl }}"'), true);
    assert.equal(html.includes("{{ doubleoptin }}"), false);
    assert.equal(html.includes("Confirm your email address."), true);
    assert.equal(html.includes("Paid Early Access"), true);
    assert.equal(html.includes("No payment is required at this stage."), true);
    assert.equal(html.includes("CONFIRM MY EMAIL"), true);
  });
});

describe("CLI target parsing & sync config isolation", () => {
  it("defaults to free-beta and parses paid-early-access explicitly", () => {
    assert.deepEqual(parseTemplateCliTarget([]), {
      ok: true,
      target: "free-beta",
    });
    assert.deepEqual(
      parseTemplateCliTarget(["--template", "paid-early-access"]),
      { ok: true, target: "paid-early-access" }
    );
    assert.deepEqual(
      parseTemplateCliTarget(["--template=paid-early-access"]),
      { ok: true, target: "paid-early-access" }
    );
    assert.equal(parseTemplateCliTarget(["--template", "invalid"]).ok, false);
    assert.equal(parseTemplateCliTarget(["--unknown"]).ok, false);
  });

  it("rejects empty HTML, missing DOIurl, and disallowed {{ doubleoptin }}", () => {
    assert.equal(validateTemplateHtml("").ok, false);
    assert.equal(
      validateTemplateHtml(
        "<html><body><a href='https://example.com'>Confirm</a></body></html>"
      ).ok,
      false
    );
    const wrongPlaceholder = validateTemplateHtml(
      '<html><body><a href="{{ doubleoptin }}">Confirm</a></body></html>'
    );
    assert.equal(wrongPlaceholder.ok, false);
    if (!wrongPlaceholder.ok) {
      assert.equal(
        wrongPlaceholder.message.includes(REQUIRED_DOI_PLACEHOLDER),
        true
      );
    }
  });

  it("never falls back from BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID to BREVO_DOI_TEMPLATE_ID and rejects colliding IDs", () => {
    const paidCreate = parseTemplateSyncConfig(
      { ...BASE_ENV, BREVO_DOI_TEMPLATE_ID: "5" },
      "paid-early-access"
    );
    assert.equal(paidCreate.ok, true);
    if (paidCreate.ok) {
      assert.equal(paidCreate.config.templateId, null);
      assert.equal(
        paidCreate.config.envVarName,
        "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID"
      );
    }

    const collision = parseTemplateSyncConfig(
      {
        ...BASE_ENV,
        BREVO_DOI_TEMPLATE_ID: "5",
        BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID: "5",
      },
      "paid-early-access"
    );
    assert.equal(collision.ok, false);
    if (!collision.ok) {
      assert.equal(collision.message.includes("must not equal"), true);
    }
  });
});

describe("syncBrevoDoiTemplate (mocked Brevo API)", () => {
  it("creates free-beta template via POST and verifies isActive + doiTemplate via GET when ID is absent", async () => {
    const calls: Array<{ url: string; method?: string; init?: RequestInit }> =
      [];

    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), method: init?.method, init });
      if (init?.method === "POST") {
        return new Response(JSON.stringify({ id: 128 }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ id: 128, isActive: true, doiTemplate: true }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await syncBrevoDoiTemplate({
      env: BASE_ENV,
      htmlContent: VALID_HTML,
      fetchImpl: mockFetch,
    });

    assert.deepEqual(result, {
      ok: true,
      target: "free-beta",
      envVarName: "BREVO_DOI_TEMPLATE_ID",
      action: "created",
      templateId: 128,
      isActive: true,
      doiTemplate: true,
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.url, BREVO_SMTP_TEMPLATES_BASE_URL);
    assert.equal(calls[0]?.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      templateName: DEFAULT_TEMPLATE_NAME,
      subject: DEFAULT_TEMPLATE_SUBJECT,
      sender: {
        name: "InterviewKGB",
        email: "hello@interviewkgb.com",
      },
      htmlContent: VALID_HTML,
      isActive: true,
      tag: DEFAULT_TEMPLATE_TAG,
    });
  });

  it("creates a brand-new Paid Early Access template via POST even when BREVO_DOI_TEMPLATE_ID=5 is set", async () => {
    const calls: Array<{ url: string; method?: string; init?: RequestInit }> =
      [];

    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), method: init?.method, init });
      if (init?.method === "POST") {
        return new Response(JSON.stringify({ id: 14 }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ id: 14, isActive: true, doiTemplate: true }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await syncBrevoDoiTemplate({
      env: { ...BASE_ENV, BREVO_DOI_TEMPLATE_ID: "5" },
      htmlContent: VALID_HTML,
      target: "paid-early-access",
      fetchImpl: mockFetch,
    });

    assert.deepEqual(result, {
      ok: true,
      target: "paid-early-access",
      envVarName: "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID",
      action: "created",
      templateId: 14,
      isActive: true,
      doiTemplate: true,
    });
    assert.equal(calls[0]?.method, "POST");
    assert.equal(calls[0]?.url, BREVO_SMTP_TEMPLATES_BASE_URL);
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      templateName: PAID_TEMPLATE_NAME,
      subject: PAID_TEMPLATE_SUBJECT,
      sender: {
        name: "InterviewKGB",
        email: "hello@interviewkgb.com",
      },
      htmlContent: VALID_HTML,
      isActive: true,
      tag: DEFAULT_TEMPLATE_TAG,
    });
  });

  it("updates existing Paid Early Access template via PUT when its own ID is configured", async () => {
    const calls: Array<{ url: string; method?: string }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), method: init?.method });
      if (init?.method === "PUT") {
        return new Response(null, { status: 204 });
      }
      return new Response(
        JSON.stringify({ id: 14, isActive: true, doiTemplate: true }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await syncBrevoDoiTemplate({
      env: {
        ...BASE_ENV,
        BREVO_DOI_TEMPLATE_ID: "5",
        BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID: "14",
      },
      htmlContent: VALID_HTML,
      target: "paid-early-access",
      fetchImpl: mockFetch,
    });

    assert.deepEqual(result, {
      ok: true,
      target: "paid-early-access",
      envVarName: "BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID",
      action: "updated",
      templateId: 14,
      isActive: true,
      doiTemplate: true,
    });
    assert.deepEqual(calls, [
      { url: `${BREVO_SMTP_TEMPLATES_BASE_URL}/14`, method: "PUT" },
      { url: `${BREVO_SMTP_TEMPLATES_BASE_URL}/14`, method: "GET" },
    ]);
  });

  it("fails synchronization clearly if Brevo reports doiTemplate !== true or isActive !== true", async () => {
    for (const flags of [
      { isActive: true, doiTemplate: false },
      { isActive: false, doiTemplate: true },
    ]) {
      const mockFetch: typeof fetch = async (_input, init) => {
        if (init?.method === "PUT") {
          return new Response(null, { status: 204 });
        }
        return new Response(JSON.stringify({ id: 55, ...flags }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      };

      const result = await syncBrevoDoiTemplate({
        env: { ...BASE_ENV, BREVO_DOI_TEMPLATE_ID: "55" },
        htmlContent: VALID_HTML,
        fetchImpl: mockFetch,
      });

      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.templateId, 55);
        assert.equal(result.error.includes("failed DOI verification"), true);
      }
    }
  });

  it("handles Brevo API errors cleanly and redacts BREVO_API_KEY", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          code: "unauthorized",
          message: "Rejected key xkeysib-test-template-secret",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );

    const result = await syncBrevoDoiTemplate({
      env: BASE_ENV,
      htmlContent: VALID_HTML,
      fetchImpl: mockFetch,
    });

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.status, 401);
      assert.equal(result.error.includes("xkeysib-test-template-secret"), false);
      assert.equal(result.error.includes("[REDACTED]"), true);
    }
  });
});
