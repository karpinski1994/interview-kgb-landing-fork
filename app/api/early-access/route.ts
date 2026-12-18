/**
 * Early-access Double Opt-In (DOI) and live beta-spots API route.
 *
 * GET /api/early-access:
 *   Returns live confirmed Founding Beta Wishlist availability fetched directly
 *   from Brevo on every request (`connection()` + `Cache-Control: no-store`).
 *   Never exposes `BREVO_API_KEY` or subscriber emails.
 *
 * POST /api/early-access:
 *   1. Enforces durable Upstash Redis rate limiting when configured via HTTPS.
 *   2. Enforces a strict 2 KB request body limit before calling `JSON.parse`.
 *   3. Checks existing Brevo contact state, enforces live 50-spot capacity
 *      (plus atomic pending-confirmation holds when Upstash is configured),
 *      and initiates Brevo's Double Opt-In confirmation email.
 */
import { connection, NextResponse } from "next/server";
import {
  BETA_SOLD_OUT_MESSAGE,
  readBoundedJsonBody,
} from "@/lib/brevo-doi";
import { fetchBetaSpots } from "@/lib/brevo-spots";
import { checkEarlyAccessRateLimit } from "@/lib/rate-limit";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

export async function GET(): Promise<NextResponse> {
  await connection();

  const spots = await fetchBetaSpots({ env: process.env });
  if (!spots.ok) {
    return NextResponse.json(
      { error: "Unable to load live beta availability right now." },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(spots.data, {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
}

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

  // Wave 1 (Brevo list ID 3) is permanently closed to new signups so every new
  // Wave 2 registration routes exclusively to `/api/paid-early-access` (list ID 4).
  return NextResponse.json(
    { error: BETA_SOLD_OUT_MESSAGE, soldOut: true },
    { status: 409, headers: NO_STORE_HEADERS }
  );
}
