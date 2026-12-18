"use client";

import { useCallback, useState, type FormEvent } from "react";
import {
  ZEPHYR_DOSSIER_DATASET,
  ZEPHYR_RESEARCH_FINDINGS,
} from "@/data/dossier";
import { AgentMark } from "@/components/brand/agent-mark";
import { DossierFrame } from "@/components/visual/dossier-frame";
import { DossierPreview } from "./dossier-preview";
import { EcgInvestigationMonitor } from "./ecg-investigation-monitor";

type DemoPhase = "idle" | "investigating" | "ready";

const INPUT_CLASSES =
  "rounded-lg border border-neutral-800 bg-black px-3.5 py-2 text-sm text-neutral-100 placeholder-neutral-500 outline-none transition-colors focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500";

const LABEL_CLASSES =
  "text-xs font-medium uppercase tracking-wide text-neutral-300";

/**
 * Interactive preconfigured Zephyr Cloud investigation demo using the exact
 * form & control styling from GranularSourceControls.tsx in
 * interview-questions-investigator/frontend.
 */
export function ZephyrInvestigationDemo() {
  const [phase, setPhase] = useState<DemoPhase>("idle");
  const [reducedMotion, setReducedMotion] = useState(false);

  // Interactive form controls matching GranularSourceControls.tsx
  const [depth, setDepth] = useState("deep");

  const startDemo = useCallback(() => {
    if (phase !== "idle") return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(prefersReduced);
    setPhase("investigating");
  }, [phase]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      startDemo();
    },
    [startDemo]
  );

  const completeDemo = useCallback(() => {
    setPhase("ready");
  }, []);

  const replayDemo = useCallback(() => {
    setPhase("idle");
  }, []);

  if (phase === "ready") {
    return (
      <DossierPreview
        dataset={ZEPHYR_DOSSIER_DATASET}
        onReplay={replayDemo}
      />
    );
  }

  const { meta } = ZEPHYR_DOSSIER_DATASET;

  const isIdle = phase === "idle";

  return (
    <div className="relative">
      <DossierFrame
        className={
          isIdle
            ? "border-accent-crimson/40 bg-[#0A0708]/95 animate-demo-aura"
            : undefined
        }
        topHighlightClassName={
          isIdle ? "via-accent-crimson-light/75" : undefined
        }
        animatedBorder
      >
      {/* Top Cockpit Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-neutral-800/80 bg-neutral-950/90 py-2.5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <AgentMark
            size={16}
            className="text-accent-brass"
            active={!isIdle}
          />
          <span className="inline-flex items-center rounded-full border border-accent-brass/30 bg-accent-brass/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent-brass">
            Preconfigured Demo
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-neutral-800 bg-neutral-900 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
            Concept Preview
          </span>
        </div>
      </div>

      {phase === "idle" ? (
        <div className="p-5 sm:px-8 sm:py-6">
          <div className="rounded-xl border border-neutral-800/80 bg-neutral-950/40 p-5 backdrop-blur-sm transition-all hover:border-neutral-700/80">
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-4">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label htmlFor="demo-company" className={LABEL_CLASSES}>
                  Company
                </label>
                <input
                  id="demo-company"
                  name="company"
                  value={meta.company}
                  readOnly
                  aria-invalid="false"
                  placeholder="Google"
                  className={INPUT_CLASSES}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="demo-role" className={LABEL_CLASSES}>
                  Role
                </label>
                <input
                  id="demo-role"
                  name="role"
                  value={meta.role}
                  readOnly
                  aria-invalid="false"
                  placeholder="Senior Software Engineer"
                  className={INPUT_CLASSES}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="depth" className={LABEL_CLASSES}>
                  Depth
                </label>
                <div className="relative">
                  <select
                    id="depth"
                    name="depth"
                    value={depth}
                    onChange={(e) => setDepth(e.target.value)}
                    className={`${INPUT_CLASSES} w-full appearance-none pr-9`}
                  >
                    <option value="quick">Quick</option>
                    <option value="standard">Standard</option>
                    <option value="deep">Deep</option>
                  </select>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </div>

              <div className="sm:col-span-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
                <div>
                  <div className="inline-block rounded border border-neutral-800 bg-neutral-900/80 px-2.5 py-1 text-xs text-neutral-300">
                    Preconfigured demo: <strong>{meta.company}</strong> •{" "}
                    {meta.role} (precomputed public signals)
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-zinc-400 sm:whitespace-nowrap">
                    Instant preview · No signup required
                  </p>
                </div>

                <button
                  type="submit"
                  className={`${
                    isIdle ? "btn-run-pulse" : ""
                  } inline-flex w-full sm:w-auto shrink-0 items-center justify-center rounded-lg bg-white px-6 py-3 text-sm font-semibold text-black transition-colors hover:bg-zinc-100 disabled:opacity-40 disabled:pointer-events-none cursor-pointer`}
                >
                  Run Sample Investigation
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        <EcgInvestigationMonitor
          findings={ZEPHYR_RESEARCH_FINDINGS}
          reducedMotion={reducedMotion}
          onComplete={completeDemo}
          onSkip={completeDemo}
        />
      )}
      </DossierFrame>

      {isIdle && (
        <div
          aria-hidden="true"
          data-testid="demo-try-here-annotation"
          className="pointer-events-none select-none hidden xl:flex flex-col items-end absolute -right-[112px] bottom-[44px] z-20"
        >
          <span
            className="mr-1 -mb-1 -rotate-6 text-[23px] font-medium leading-none tracking-[0.02em] text-neutral-300/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
            style={{
              fontFamily:
                'var(--font-handwritten), "Bradley Hand", "Segoe Print", cursive',
            }}
          >
            try here
          </span>
          <svg
            width="156"
            height="72"
            viewBox="0 0 156 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="overflow-visible text-neutral-300/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
          >
            {/* Organic hand-drawn curved dashed shaft sweeping from outside right inward toward the CTA */}
            <path
              d="M 142 8 C 138 38, 108 58, 56 54 C 38 52.5, 24 49, 10 47"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="6 5 9 4 5 5 8 4"
            />
            {/* Hand-drawn pointed arrowhead */}
            <path
              d="M 22 39.5 L 8.5 46.8 L 19.5 56"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
