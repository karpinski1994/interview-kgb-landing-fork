import { AnchorLink } from "@/components/ui/anchor-link";
import { SectionIndex } from "@/components/brand/section-index";
import { EvidenceBadge } from "@/components/visual/evidence-badge";
import { GridBackground } from "@/components/visual/grid-background";
import { Reveal } from "@/components/ui/reveal";
import { PromoVideoPlaceholder } from "@/components/ui/promo-video-placeholder";

const DOSSIER_DELIVERABLES = [
  "Candidate-reported interview experiences",
  "Hiring team intelligence",
  "Engineering footprint",
  "Ranked interview questions",
  "Supporting evidence and sources",
];

export function DossierSection() {
  return (
    <Reveal
      id="the-dossier"
      className="relative overflow-x-clip border-b border-neutral-900 bg-[#030304] py-20 lg:py-28"
    >
      <GridBackground tone="crimson" size={64} withSpotlight />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left column: Intelligence layers & Evidence Grounding Classification */}
          <div className="lg:col-span-6">
            <SectionIndex
              index="01"
              label="The Intelligence Report"
              tone="brass"
              meta="Sample Briefing"
            />
            <h2 className="heading-section mt-5 font-bold text-white">
              Your interview research.{" "}
              <span className="text-accent-crimson-light">
                Organized into one briefing.
              </span>
            </h2>
            <p className="mt-5 max-w-2xl text-base sm:text-lg text-neutral-300 leading-relaxed">
              Inspect a sample Interview KGB report—built from five core
              intelligence layers so you can see exactly what you receive:
            </p>

            <ul className="mt-5 flex flex-wrap gap-2">
              {DOSSIER_DELIVERABLES.map((item) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-950/90 px-3 py-1 font-mono text-[11px] text-neutral-200"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-accent-brass"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-xl border border-neutral-800/90 bg-neutral-950/90 p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
                Evidence Grounding Classification
              </p>
              <p className="mt-1.5 text-xs text-neutral-400 leading-relaxed">
                Every finding makes clear what is documented, what is inferred
                and which sources support it:
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <EvidenceBadge grounding="direct_evidence" />
                <EvidenceBadge grounding="inferred" />
                <EvidenceBadge grounding="general_knowledge" />
              </div>
            </div>
          </div>

          {/* Right column: Product Walkthrough Showcase */}
          <div className="lg:col-span-6">
            <PromoVideoPlaceholder />
          </div>
        </div>

        {/* Static inline conversion banner below the 2-column grid */}
        <div className="mx-auto mt-12 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent-brass/20 bg-neutral-950/80 px-6 py-4">
          <p className="text-sm text-neutral-300">
            Want a briefing like this for your next target company?{" "}
            <span className="font-mono text-xs text-accent-brass">
              Wave 1 (50 free spots) filled in &lt;24h · Join Wave 2 for
              pay-per-tokens founding pricing.
            </span>
          </p>
          <AnchorLink
            href="#early-access"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-xs font-semibold text-black shadow-sm transition-colors hover:bg-neutral-200"
          >
            <span>Join Wave 2 Early Access</span>
            <span aria-hidden="true">→</span>
          </AnchorLink>
        </div>
      </div>
    </Reveal>
  );
}
