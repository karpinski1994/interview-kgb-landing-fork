/**
 * Wave 2 / Paid Early Access single opt-in signup endpoint.
 *
 * POST /api/paid-early-access:
 *   1. Enforces the same durable Upstash Redis rate limiting (HTTPS-only,
 *      trusted Vercel IP extraction) used by `/api/early-access`.
 *   2. Enforces a strict 2 KB request body limit before calling `JSON.parse`.
 *   3. Immediately adds the contact to Brevo List #4
 *      (`BREVO_PAID_EARLY_ACCESS_LIST_ID`) via `POST /v3/contacts`
 *      (`updateEnabled: true`), handling already-subscribed emails gracefully.
 *   4. Sends an instant plain-text welcome email via `POST /v3/smtp/email`
 *      from `BREVO_SENDER_EMAIL` (`hello@interviewkgb.com`), failing open if
 *      the welcome email fails after the contact was added to List #4.
 */
import { NextResponse } from "next/server";
import { readBoundedJsonBody } from "@/lib/brevo-doi";
import { handlePaidEarlyAccessSubmission } from "@/lib/paid-early-access";
import { checkEarlyAccessRateLimit } from "@/lib/rate-limit";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

export async function POST(request: Request): Promise<NextResponse> {
  const rateLimit = await checkEarlyAccessRateLimit({
    request,
    env: process.env,
  });

  if (rateLimit.status === "config_error") {
    return NextResponse.json(
      { error: "Signup is temporarily unavailable. Please try again later." },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const parsed = await readBoundedJsonBody(request);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE_HEADERS }
    );
  }

  const result = await handlePaidEarlyAccessSubmission({
    body: parsed.body,
    env: process.env,
  });

  return NextResponse.json(result.body, {
    status: result.status,
    headers: NO_STORE_HEADERS,
  });
}
