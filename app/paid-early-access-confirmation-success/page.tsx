import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { AgentWatermark } from "@/components/brand/agent-mark";
import { DossierCornerReticles } from "@/components/visual/dossier-frame";
import { GridBackground } from "@/components/visual/grid-background";

export const metadata: Metadata = {
  title: "Paid Early Access Confirmation",
  description:
    "Confirmation page for the Interview KGB Paid Early Access interest list.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PaidEarlyAccessConfirmationSuccessPage() {
  return (
    <>
      <SiteHeader />
      <main className="relative flex flex-1 w-full items-center justify-center overflow-hidden bg-[#040504] py-28 sm:py-36">
        <GridBackground tone="brass" size={64} withSpotlight />

        <div className="relative mx-auto w-full max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-accent-brass/35 bg-[#080909] p-8 sm:p-12 shadow-[0_32px_100px_rgba(0,0,0,0.85)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-brass/80 to-transparent"
            />
            <DossierCornerReticles />

            <AgentWatermark className="absolute -right-12 -top-12 h-[320px] w-[320px] text-accent-brass opacity-[0.03]" />

            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent-brass/35 bg-accent-brass/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-brass">
                <span aria-hidden="true">✓</span>
                <span>PAID EARLY ACCESS</span>
              </div>

              <h1 className="heading-section mt-6 font-bold text-white">
                Your email is{" "}
                <span className="text-accent-crimson-light">confirmed.</span>
              </h1>

              <p className="mt-4 text-base sm:text-lg text-neutral-200 leading-relaxed">
                If you arrived here from your Paid Early Access confirmation
                link, you&apos;re now on the InterviewKGB Paid Early Access
                interest list. We&apos;ll contact you with details when paid
                access becomes available.
              </p>

              <p className="mt-3 text-sm font-medium text-accent-brass leading-relaxed">
                No payment is required at this stage.
              </p>

              <p className="mt-3 text-sm text-neutral-400 leading-relaxed">
                Haven&apos;t requested a confirmation email yet? Head back to
                the landing page to submit your email address and receive your
                confirmation link.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-accent-crimson/40 bg-accent-crimson px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-crimson-light"
                >
                  <span>Back to Interview KGB</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
