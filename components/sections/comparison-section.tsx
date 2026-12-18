import { SectionIndex } from "@/components/brand/section-index";
import { StatusIndicator } from "@/components/brand/status-indicator";
import { Reveal } from "@/components/ui/reveal";

const COMPARISON_ROWS = [
  {
    index: "01",
    generic: "Generic questions.",
    kgb: "Company-specific research.",
  },
  {
    index: "02",
    generic: "General technical topics.",
    kgb: "Role-specific intelligence.",
  },
  {
    index: "03",
    generic: "Suggestions without company context.",
    kgb: "Evidence-backed findings.",
  },
  {
    index: "04",
    generic: "Manual research required.",
    kgb: "Consolidated intelligence report.",
  },
];

export function ComparisonSection() {
  return (
    <Reveal
      id="the-difference"
      className="border-b border-neutral-900 bg-black py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <SectionIndex
            index="02"
            label="Generic AI vs. Interview KGB"
            tone="brass"
            meta="Why Specific Research Wins"
          />
          <h2 className="heading-section mt-5 font-bold text-white">
            ChatGPT gives you random questions.{" "}
            <span className="text-accent-crimson-light">
              Interview KGB gives you evidence-based predictions with sources.
            </span>
          </h2>
          <p className="mt-5 text-base sm:text-lg text-neutral-400 leading-relaxed">
            Generic AI can generate plausible questions for any role. Interview
            KGB coordinates specialized investigation across company, team, and
            candidate signals—delivering a structured, evidence-backed briefing.
          </p>
        </div>

        {/* Side-by-side architectural contrast */}
        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          {/* Generic AI column — cold, lifeless slate (never brand red) */}
          <div className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-900/40 px-6 py-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  Generic AI
                </p>
                <p className="mt-0.5 text-xs text-zinc-600">
                  Plausible suggestions without company-specific evidence
                </p>
              </div>
              <StatusIndicator status="conflict" label="ungrounded" />
            </div>

            <ul className="divide-y divide-zinc-800/70 px-6">
              {COMPARISON_ROWS.map((row) => (
                <li
                  key={`generic-${row.index}`}
                  className="flex items-center gap-3.5 py-4 text-sm text-zinc-500"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-zinc-700/70 bg-zinc-800/50 font-mono text-xs text-zinc-500"
                  >
                    ✕
                  </span>
                  <span>{row.generic}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Interview KGB column — elevated obsidian, crimson specular edge, brass verification */}
          <div className="relative overflow-hidden rounded-2xl border border-accent-crimson/35 bg-[#0A0B0D] shadow-[0_0_50px_rgba(225,29,46,0.08)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-crimson/60 to-transparent"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-accent-crimson/20 bg-accent-crimson/[0.05] px-6 py-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-white">
                  Interview KGB
                </p>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Source-supported company &amp; engineering team investigation
                </p>
              </div>
              <StatusIndicator status="completed" label="evidence-backed" />
            </div>

            <ul className="divide-y divide-neutral-800/70 px-6">
              {COMPARISON_ROWS.map((row) => (
                <li
                  key={`kgb-${row.index}`}
                  className="flex items-center gap-3.5 py-4 text-sm font-medium text-neutral-100"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-accent-brass/30 bg-accent-brass/10 font-mono text-xs text-accent-brass"
                  >
                    ✓
                  </span>
                  <span>{row.kgb}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-10 text-base sm:text-lg font-medium text-neutral-300">
          The goal isn&apos;t to replace AI.{" "}
          <span className="text-white">
            It&apos;s to give your preparation a better research foundation.
          </span>
        </p>
      </div>
    </Reveal>
  );
}
