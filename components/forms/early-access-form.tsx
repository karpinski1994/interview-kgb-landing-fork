"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { HoneypotField } from "@/components/forms/honeypot-field";
import {
  subscribeEarlyAccess,
  subscribePaidEarlyAccess,
  type SubscribeSuccessState,
} from "@/lib/early-access";

export interface EarlyAccessFormProps {
  mode?: "free" | "paid";
  initialEmail?: string;
  onSuccess?: (email: string) => void;
  onSoldOut?: (preservedEmail: string) => void;
  onFreeBetaAvailable?: (remainingSpots?: number) => void;
  variant?: "stacked" | "inline";
  submitLabel?: string;
  reassurance?: string;
}

const EMAIL_ERROR = "Please enter a valid email address.";
const FREE_CONFIRMATION_MESSAGE =
  "Check your inbox for a confirmation email. You must confirm your email address before joining the InterviewKGB Founding Beta Wishlist.";
const PAID_SUBSCRIBED_MESSAGE =
  "You're in! Your Wave 2 Founding spot is reserved. Watch your inbox for a quick note from Patryk.";

function ConfirmationSuccessPanel({
  mode,
  state,
  email,
  message,
  onReset,
}: {
  mode: "free" | "paid";
  state: SubscribeSuccessState;
  email: string;
  message: string;
  onReset: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  const isPaid = mode === "paid";
  const isAlreadyConfirmed = state === "already_confirmed";
  const isAlreadyFreeBeta = state === "already_free_beta";
  const isExistingMember = isAlreadyConfirmed || isAlreadyFreeBeta;
  const isWave2Subscribed = isPaid && !isExistingMember;

  const eyebrow = isAlreadyFreeBeta
    ? "Wave 1 · Founding Beta"
    : isPaid
      ? "Wave 2 · Founding Access"
      : isAlreadyConfirmed
        ? "Founding Beta Wishlist"
        : "Action Required · Double Opt-In";

  const heading = isAlreadyFreeBeta
    ? "ALREADY IN WAVE 1"
    : isAlreadyConfirmed
      ? isPaid
        ? "ALREADY RESERVED"
        : "ALREADY CONFIRMED"
      : isPaid
        ? "YOU'RE IN!"
        : "CHECK YOUR INBOX";

  const showCheckmarkIcon = isExistingMember || isWave2Subscribed;

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="status"
      aria-live="polite"
      data-testid={
        isPaid ? "paid-early-access-success" : "free-beta-success"
      }
      className={cn(
        "relative overflow-hidden rounded-xl border-2 p-5 sm:p-6 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent-brass",
        isPaid
          ? "border-accent-brass/75 bg-gradient-to-b from-[#1a150b] via-[#110e09] to-[#08080a] shadow-[0_0_0_1px_rgba(225,29,46,0.22),0_20px_50px_rgba(212,184,120,0.2)]"
          : "border-accent-crimson/70 bg-gradient-to-b from-[#1a0a0e] via-[#10090b] to-[#08080a] shadow-[0_0_0_1px_rgba(212,184,120,0.22),0_20px_50px_rgba(225,29,46,0.26)]"
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-accent-crimson via-accent-brass to-accent-crimson"
      />

      <div className="flex items-center gap-3.5">
        <div
          aria-hidden="true"
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-white",
            isPaid
              ? "border-accent-brass/70 bg-accent-brass/20 shadow-[0_0_24px_rgba(212,184,120,0.3)]"
              : "border-accent-crimson/65 bg-accent-crimson/20 shadow-[0_0_24px_rgba(225,29,46,0.35)]"
          )}
        >
          {showCheckmarkIcon ? (
            <svg
              className="h-5 w-5 text-accent-brass"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
          ) : (
            <svg
              className="h-5 w-5 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M22 6l-10 7L2 6" />
            </svg>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-brass">
            {eyebrow}
          </p>

          <h3 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-white">
            {heading}
          </h3>
        </div>
      </div>

      <div className="mt-4">
        {isExistingMember ? (
          <p className="text-sm text-neutral-100 leading-relaxed">
            <span className="inline-block rounded border border-accent-brass/45 bg-black/80 px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-white break-all">
              {email}
            </span>{" "}
            {message}
          </p>
        ) : isWave2Subscribed ? (
          <>
            <p className="text-sm sm:text-base font-medium text-neutral-100 leading-relaxed">
              {message}
            </p>

            <p className="mt-2.5 text-xs text-neutral-300 leading-relaxed">
              Reserved for{" "}
              <span className="inline-block rounded border border-accent-brass/45 bg-black/80 px-2 py-0.5 font-mono text-xs font-semibold text-white break-all">
                {email}
              </span>
            </p>

            <p className="mt-3.5 border-t border-neutral-800/90 pt-3 text-xs text-neutral-300 leading-relaxed">
              No extra confirmation step needed—hit reply on Patryk&apos;s email
              anytime to share the company and role you&apos;re targeting next.
            </p>
          </>
        ) : (
          <>
            <p className="text-sm sm:text-base font-semibold text-accent-brass">
              Your confirmation email is on its way.
            </p>

            <p className="mt-2.5 text-sm text-neutral-100 leading-relaxed">
              We sent a confirmation link to{" "}
              <span className="inline-block rounded border border-accent-brass/45 bg-black/80 px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-white break-all">
                {email}
              </span>
              . Click the link in that email to confirm your address and secure
              your place on the InterviewKGB Founding Beta Wishlist.
            </p>

            <p className="mt-3.5 border-t border-neutral-800/90 pt-3 text-xs text-neutral-300 leading-relaxed">
              Email confirmation is required before your request is completed.
              If you don&apos;t see it within a minute, check your spam or
              promotions folder.
            </p>
          </>
        )}

        <button
          type="button"
          onClick={onReset}
          className="mt-3.5 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-neutral-300 underline decoration-neutral-600 underline-offset-4 transition-colors hover:text-white hover:decoration-accent-brass cursor-pointer"
        >
          Use a different email
        </button>
      </div>
    </div>
  );
}

export function EarlyAccessForm({
  mode = "free",
  initialEmail = "",
  onSuccess,
  onSoldOut,
  onFreeBetaAvailable,
  variant = "stacked",
  submitLabel,
  reassurance,
}: EarlyAccessFormProps = {}) {
  const [email, setEmail] = useState(initialEmail);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [successState, setSuccessState] = useState<SubscribeSuccessState>(
    mode === "paid" ? "subscribed" : "confirmation_sent"
  );
  const [successMessage, setSuccessMessage] = useState<string>(
    mode === "paid" ? PAID_SUBSCRIBED_MESSAGE : FREE_CONFIRMATION_MESSAGE
  );
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const resolvedSubmitLabel =
    submitLabel ??
    (mode === "paid" ? "Reserve My Founding Spot" : "Join Wave 2 Early Access");

  const isValidEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      setTouched(true);

      if (!isValidEmail(email)) {
        setError(EMAIL_ERROR);
        return;
      }

      setStatus("submitting");
      setError(null);

      try {
        const result =
          mode === "paid"
            ? await subscribePaidEarlyAccess(email, { website })
            : await subscribeEarlyAccess(email, { website });

        if (!result.ok) {
          if (mode === "free" && result.soldOut) {
            setStatus("idle");
            onSoldOut?.(email.trim());
            return;
          }
          if (mode === "paid" && result.freeBetaAvailable) {
            setStatus("idle");
            onFreeBetaAvailable?.(result.remainingSpots);
            return;
          }
          setStatus("error");
          setError(result.error ?? "Something went wrong. Please try again.");
          return;
        }

        const confirmedAddress = result.email ?? email.trim().toLowerCase();
        setSubmittedEmail(confirmedAddress);
        setSuccessState(
          result.state ?? (mode === "paid" ? "subscribed" : "confirmation_sent")
        );
        setSuccessMessage(
          result.message ??
            (mode === "paid"
              ? PAID_SUBSCRIBED_MESSAGE
              : FREE_CONFIRMATION_MESSAGE)
        );
        setStatus("success");
        onSuccess?.(confirmedAddress);
      } catch {
        setStatus("error");
        setError("Something went wrong. Please try again.");
      }
    },
    [email, website, mode, onSuccess, onSoldOut, onFreeBetaAvailable]
  );

  const handleReset = useCallback(() => {
    setEmail("");
    setSubmittedEmail("");
    setWebsite("");
    setStatus("idle");
    setError(null);
    setTouched(false);
  }, []);

  if (status === "success") {
    return (
      <ConfirmationSuccessPanel
        mode={mode}
        state={successState}
        email={submittedEmail}
        message={successMessage}
        onReset={handleReset}
      />
    );
  }

  const inputId =
    mode === "paid"
      ? "paid-early-access-email"
      : variant === "inline"
        ? "hero-beta-email"
        : "early-access-email";
  const showValidationError = touched && !isValidEmail(email);

  if (variant === "inline") {
    return (
      <form onSubmit={handleSubmit} className="w-full" noValidate>
        <HoneypotField
          id={`${inputId}-website`}
          value={website}
          onChange={setWebsite}
        />
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor={inputId} className="sr-only">
              Email address
            </label>
            <input
              id={inputId}
              name="email"
              type="email"
              autoComplete="email"
              required
              autoCapitalize="none"
              spellCheck="false"
              disabled={status === "submitting"}
              className={cn(
                "h-12 w-full rounded-lg border bg-black px-4 text-sm text-neutral-100 placeholder-neutral-500 outline-none transition-colors focus:ring-1 disabled:opacity-60",
                showValidationError
                  ? "border-rose-500/70 focus:border-rose-500 focus:ring-rose-500"
                  : "border-neutral-800 hover:border-neutral-700 focus:border-accent-crimson focus:ring-accent-crimson"
              )}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder="you@email.com"
            />
          </div>
          <Button
            type="submit"
            variant="crimson"
            size="lg"
            className="h-12 shrink-0 px-6"
            disabled={status === "submitting"}
          >
            <span>
              {status === "submitting" ? "Joining…" : resolvedSubmitLabel}
            </span>
            {status !== "submitting" && <span aria-hidden="true">→</span>}
          </Button>
        </div>

        {showValidationError && (
          <p className="mt-2 text-xs text-rose-400" role="alert">
            {EMAIL_ERROR}
          </p>
        )}

        {status === "error" && (
          <p className="mt-2 text-xs text-rose-300" role="alert">
            {error}
          </p>
        )}

        {reassurance && (
          <p className="mt-2.5 font-mono text-[11px] text-neutral-400">
            {reassurance}
          </p>
        )}
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
      <HoneypotField
        id={`${inputId}-website`}
        value={website}
        onChange={setWebsite}
      />
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={inputId}
          className="text-xs font-medium uppercase tracking-wide text-neutral-300"
        >
          Email address
        </label>
        <input
          id={inputId}
          name="email"
          type="email"
          autoComplete="email"
          required
          autoCapitalize="none"
          spellCheck="false"
          disabled={status === "submitting"}
          className={cn(
            "h-11 w-full rounded-lg border bg-black px-3.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none transition-colors focus:ring-1 disabled:opacity-60",
            showValidationError
              ? "border-rose-500/70 focus:border-rose-500 focus:ring-rose-500"
              : mode === "paid"
                ? "border-accent-brass/35 hover:border-accent-brass/55 focus:border-accent-crimson focus:ring-accent-crimson"
                : "border-neutral-800 hover:border-neutral-700 focus:border-accent-crimson focus:ring-accent-crimson"
          )}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="you@email.com"
        />
        {showValidationError && (
          <p className="text-xs text-rose-400" role="alert">
            {EMAIL_ERROR}
          </p>
        )}
      </div>

      <Button
        type="submit"
        variant="crimson"
        size="lg"
        className="w-full"
        disabled={status === "submitting"}
      >
        <span>
          {status === "submitting" ? "Joining…" : resolvedSubmitLabel}
        </span>
        {status !== "submitting" && <span aria-hidden="true">→</span>}
      </Button>

      {status === "error" && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
          role="alert"
        >
          <span aria-hidden="true">✕</span>
          <span>{error}</span>
          <button
            type="button"
            onClick={handleReset}
            className="ml-auto underline underline-offset-2 hover:text-white transition-colors cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}
    </form>
  );
}
