/**
 * Client-side integration boundary for both InterviewKGB signup paths:
 *   1. Free Founding Beta Wishlist (`GET/POST /api/early-access`, Brevo list 3)
 *   2. Paid Early Access Interest List (`POST /api/paid-early-access`, Brevo list 4)
 *
 * Keeps all Brevo and Upstash credentials strictly server-side. The success UI
 * is shown only when the backend genuinely accepts the request.
 */
export type SubscribeSuccessState =
  | "subscribed"
  | "confirmation_sent"
  | "already_confirmed"
  | "already_free_beta";

export interface BetaSpotsClientSnapshot {
  capacity: number;
  confirmedSubscribers: number;
  pendingReservations: number;
  remainingSpots: number;
  soldOut: boolean;
}

export interface SubscribeResult {
  ok: boolean;
  state?: SubscribeSuccessState;
  message?: string;
  email?: string;
  error?: string;
  soldOut?: boolean;
  freeBetaAvailable?: boolean;
  remainingSpots?: number;
}

export interface SubscribeOptions {
  website?: string;
}

export async function fetchBetaSpotsClient(): Promise<
  { ok: true; data: BetaSpotsClientSnapshot } | { ok: false }
> {
  try {
    const response = await fetch("/api/early-access", {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return { ok: false };
    }

    const body = (await response.json()) as Record<string, unknown>;
    if (
      typeof body.capacity !== "number" ||
      typeof body.confirmedSubscribers !== "number" ||
      typeof body.remainingSpots !== "number" ||
      typeof body.soldOut !== "boolean"
    ) {
      return { ok: false };
    }

    return {
      ok: true,
      data: {
        capacity: body.capacity,
        confirmedSubscribers: body.confirmedSubscribers,
        pendingReservations:
          typeof body.pendingReservations === "number"
            ? body.pendingReservations
            : 0,
        remainingSpots: body.remainingSpots,
        soldOut: body.soldOut,
      },
    };
  } catch {
    return { ok: false };
  }
}

async function postSignup(
  endpoint: "/api/early-access" | "/api/paid-early-access",
  email: string,
  options: SubscribeOptions = {}
): Promise<SubscribeResult> {
  const response = await fetch(endpoint, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      website: options.website ?? "",
    }),
  });

  const body = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok) {
    return {
      ok: false,
      soldOut: body.soldOut === true,
      freeBetaAvailable: body.freeBetaAvailable === true,
      remainingSpots:
        typeof body.remainingSpots === "number"
          ? body.remainingSpots
          : undefined,
      error:
        typeof body.error === "string"
          ? body.error
          : "Unable to process your signup right now. Please try again shortly.",
    };
  }

  const state: SubscribeSuccessState | undefined =
    body.state === "subscribed" ||
    body.state === "confirmation_sent" ||
    body.state === "already_confirmed" ||
    body.state === "already_free_beta"
      ? body.state
      : undefined;

  return {
    ok: true,
    state,
    email:
      typeof body.email === "string" ? body.email : email.trim().toLowerCase(),
    message: typeof body.message === "string" ? body.message : undefined,
  };
}

export async function subscribeEarlyAccess(
  email: string,
  options: SubscribeOptions = {}
): Promise<SubscribeResult> {
  return postSignup("/api/early-access", email, options);
}

export async function subscribePaidEarlyAccess(
  email: string,
  options: SubscribeOptions = {}
): Promise<SubscribeResult> {
  return postSignup("/api/paid-early-access", email, options);
}
