import { EarlyAccessCard } from "@/components/forms/early-access-card";
import { AgentWatermark } from "@/components/brand/agent-mark";
import { SectionIndex } from "@/components/brand/section-index";
import { DossierCornerReticles } from "@/components/visual/dossier-frame";
import { GridBackground } from "@/components/visual/grid-background";
import { Reveal } from "@/components/ui/reveal";

const BENEFITS = [
  {
    lead: "No monthly subscriptions",
    detail:
      "paid per tokens usage — pay only for the tokens your investigations actually use.",
  },
  {
    lead: "Earn free credits",
    detail:
      "help us improve Interview KGB by submitting anonymized interview answers and recommending the system.",
  },
  {
    lead: "Priority onboarding",
    detail:
      "we're letting users in small batches so report quality stays high.",
  },
];

export function EarlyAccessSection() {
  return (
    <Reveal className="relative overflow-hidden border-b border-neutral-900 bg-[#040504] py-24 lg:py-32">
      <GridBackground tone="brass" size={64} withSpotlight />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          id="early-access"
          className="relative overflow-hidden rounded-2xl border border-accent-crimson/25 bg-[#080909] p-6 sm:p-10 lg:p-14 shadow-[0_32px_100px_rgba(0,0,0,0.85)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-brass/70 to-transparent"
          />
          <DossierCornerReticles />

          {/* Ultra-faint classified dossier silhouette — zero layout impact */}
          <AgentWatermark className="absolute -right-8 -top-12 h-[440px] w-[440px] text-accent-brass opacity-[0.03]" />

          <div className="relative grid gap-10 lg:grid-cols-12 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <SectionIndex
                index="07"
                label="Wave 1 Full in 24 Hours"
                tone="brass"
                meta="Wave 2 Opening Soon"
              />

              <h2 className="heading-section mt-5 font-bold text-white">
                Reserve{" "}
                <span className="text-accent-crimson-light">
                  Founding Member Pricing
                </span>
              </h2>

              <p className="mt-4 text-base sm:text-lg text-neutral-300 leading-relaxed">
                All 50 free beta spots were claimed in under 24 hours. Because
                every deep investigation runs live research agents and LLM
                analysis across 15 sources, we can&apos;t keep it free
                forever—so we&apos;re opening Wave 2 with fair, pay-as-you-go
                pricing.
              </p>

              <p className="mt-6 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-accent-brass">
                What Wave 2 Founding Members get:
              </p>

              <ul className="mt-3.5 space-y-3">
                {BENEFITS.map((benefit) => (
                  <li
                    key={benefit.lead}
                    className="flex items-start gap-3 text-sm sm:text-base text-neutral-200"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-accent-brass/30 bg-accent-brass/10 font-mono text-[11px] text-accent-brass"
                    >
                      ✓
                    </span>
                    <span>
                      <strong className="font-semibold text-white">
                        {benefit.lead}
                      </strong>{" "}
                      — {benefit.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5">
              <EarlyAccessCard />
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}
