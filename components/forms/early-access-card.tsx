"use client";

import { EarlyAccessForm } from "@/components/forms/early-access-form";

/**
 * Wave 2 Founding Access signup card.
 *
 * Wave 1 (50 free spots on Brevo list ID 3) is permanently closed to new
 * signups; every submission routes through `mode="paid"` (`POST /api/paid-early-access`)
 * into Brevo list ID 4 ("InterviewKGB Paid Early-access Wishlist").
 */
export function EarlyAccessCard() {
  return (
    <div
      data-testid="paid-early-access-card"
      className="relative overflow-hidden rounded-xl border border-accent-brass/40 bg-gradient-to-b from-[#120f0b] via-[#0a0909] to-[#08080a] p-6 sm:p-7 shadow-[0_0_0_1px_rgba(212,184,120,0.12),0_20px_50px_rgba(0,0,0,0.7)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-accent-crimson via-accent-brass to-accent-crimson"
      />

      <div className="mb-5 flex items-center justify-between gap-3 border-b border-accent-brass/20 pb-3.5">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-accent-brass">
          WAVE 2 · FOUNDING ACCESS
        </span>
        <span
          data-testid="beta-spots-badge"
          aria-live="polite"
          className="rounded-full border border-accent-brass/25 bg-accent-brass/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-accent-brass"
        >
          WAVE 2 OPEN
        </span>
      </div>

      <div className="mb-5 rounded-lg border border-accent-brass/30 bg-accent-brass/[0.08] px-4 py-3">
        <p className="text-sm font-bold text-white">
          Wave 1 full in 24 hours · Wave 2 opening soon
        </p>
        <p className="mt-0.5 text-xs text-neutral-300 leading-relaxed">
          Paid per tokens usage — pay only for the tokens your investigations
          actually use. No monthly subscriptions.
        </p>
      </div>

      <div className="mb-5 space-y-1.5">
        <p className="text-sm font-semibold text-white">
          Reserve Founding Member Pricing
        </p>
        <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
          Leave your email to get priority onboarding as Wave 2 opens in small
          batches.
        </p>
      </div>

      <EarlyAccessForm
        key="paid-early-access"
        mode="paid"
        submitLabel="Reserve My Founding Spot"
      />

      <p className="mt-4 text-xs text-neutral-400 leading-relaxed">
        No credit card required. You&apos;ll only pay when you run an
        investigation.
      </p>
    </div>
  );
}
