"use client";

import { useState } from "react";
import {
  ZEPHYR_DOSSIER_DATASET,
  type DossierDataset,
} from "@/data/dossier";
import { DossierFrame } from "@/components/visual/dossier-frame";
import { DossierHeader } from "./dossier-header";
import { DossierModule } from "./dossier-module";
import { DossierFinding } from "./dossier-finding";

const VERIFIED_STACK_CHIPS = [
  "TypeScript",
  "Node.js",
  "React",
  "Rspack",
  "Vite",
  "Nx",
  "AWS",
  "Cloudflare",
];

type DossierTab = "all" | "modules" | "questions" | "sources";

export interface DossierPreviewProps {
  dataset?: DossierDataset;
  onReplay?: () => void;
}

function ChallengeThemeIcon({ index }: { index: number }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-3.5 w-3.5 shrink-0 text-[#D4B878]",
    "aria-hidden": true,
  };

  switch (index) {
    case 0:
      return (
        <svg {...props}>
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    case 1:
      return (
        <svg {...props}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18M9 21V9" />
        </svg>
      );
    case 2:
      return (
        <svg {...props}>
          <circle cx="6" cy="6" r="3" />
          <circle cx="18" cy="6" r="3" />
          <circle cx="12" cy="18" r="3" />
          <path d="M8.5 7.5L11 15M15.5 7.5L13 15" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <polyline points="9 11 12 14 22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
  }
}

export function DossierPreview({
  dataset = ZEPHYR_DOSSIER_DATASET,
  onReplay,
}: DossierPreviewProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>("questions");
  const [showAllQuestions, setShowAllQuestions] = useState(false);

  const tabs: Array<{ id: DossierTab; label: string }> = [
    { id: "questions", label: "Ranked Questions" },
    { id: "modules", label: `Briefing Sections (${dataset.modules.length})` },
    { id: "sources", label: "Supporting Sources" },
    { id: "all", label: "Full Briefing" },
  ];

  const showModules = activeTab === "all" || activeTab === "modules";
  const showQuestions = activeTab === "all" || activeTab === "questions";
  const showSources = activeTab === "all" || activeTab === "sources";

  const visibleQuestions = showAllQuestions
    ? dataset.questions
    : dataset.questions.slice(0, 3);

  const { challengeDiscovery, glassdoorNotice } = dataset;

  return (
    <DossierFrame>
      <DossierHeader meta={dataset.meta} onReplay={onReplay} />

      <div className="space-y-6 px-5 py-5 sm:px-8 sm:py-6">
        {/* Unboxed Executive Summary + Prominent Public Interview Challenge Signal */}
        <div className="space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                Executive Summary
              </h2>
              <span className="font-mono text-[11px] text-accent-brass">
                {dataset.modules.length} briefing sections · Evidence-backed
              </span>
            </div>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-neutral-200">
              {dataset.meta.summary}
            </p>
            <ul
              aria-label="Verified engineering stack signals"
              className="mt-3 flex flex-wrap gap-1.5"
            >
              {VERIFIED_STACK_CHIPS.map((tech) => (
                <li
                  key={tech}
                  className="rounded-md border border-neutral-800 bg-neutral-900/70 px-2 py-0.5 font-mono text-[11px] text-neutral-300"
                >
                  {tech}
                </li>
              ))}
            </ul>
          </div>

          {/* Featured Public Interview Challenge Discovery */}
          <div className="overflow-hidden rounded-xl border border-[#E11D2E]/45 bg-[linear-gradient(155deg,rgba(36,10,16,0.92),rgba(13,7,9,0.96))] p-4 sm:p-5 shadow-[0_0_40px_rgba(225,29,46,0.18)]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative inline-flex h-2.5 w-2.5 shrink-0">
                  <span
                    aria-hidden="true"
                    className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E11D2E] opacity-75 motion-reduce:animate-none"
                  />
                  <span
                    aria-hidden="true"
                    className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#E11D2E] shadow-[0_0_10px_rgba(225,29,46,0.85)]"
                  />
                </span>
                <h3 className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-white">
                  {challengeDiscovery.badgeLabel}
                </h3>
              </div>

              <span className="shrink-0 rounded-full border border-[#E11D2E]/55 bg-[#E11D2E]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D4B878]">
                CRITICAL SIGNAL
              </span>
            </div>

            <p className="mt-2 text-xs sm:text-sm text-neutral-200 leading-relaxed">
              {challengeDiscovery.summary}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-12">
              {/* Central Public Repository Card */}
              <div className="sm:col-span-7 rounded-xl border border-[#E11D2E]/30 bg-black/55 p-3.5 sm:p-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D4B878]">
                  PUBLIC CHALLENGE REPOSITORY
                </p>
                <a
                  href={challengeDiscovery.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-sm sm:text-base font-bold text-white underline decoration-[#E11D2E]/60 underline-offset-4 transition-colors hover:text-[#D4B878]"
                >
                  <span>{challengeDiscovery.repoName}</span>
                  <span aria-hidden="true" className="text-xs">
                    ↗
                  </span>
                </a>
                <p className="mt-1.5 text-xs text-neutral-300">
                  Explicitly titled &ldquo;Zephyr Interview Challenge&rdquo;.
                </p>
              </div>

              {/* Repository Owner & Public Role */}
              <div className="sm:col-span-5 rounded-xl border border-neutral-800/90 bg-black/50 p-3.5 sm:p-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                  REPOSITORY OWNER &amp; PUBLIC ROLE
                </p>
                <a
                  href={challengeDiscovery.ownerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-sm font-bold text-white transition-colors hover:text-accent-brass"
                >
                  <span>{challengeDiscovery.ownerName}</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs text-neutral-400"
                  >
                    ↗
                  </span>
                </a>
                <p className="mt-1 text-xs text-neutral-300 leading-snug">
                  {challengeDiscovery.ownerRole}
                </p>
              </div>
            </div>

            {/* Four Documented Assessment Themes */}
            <div className="mt-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                FOUR ASSESSMENT THEMES DOCUMENTED IN README
              </p>
              <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {challengeDiscovery.challengeAreas.map((area, idx) => (
                  <li
                    key={area}
                    className="flex items-center gap-2 rounded-lg border border-[#E11D2E]/25 bg-black/55 px-3 py-2 font-mono text-[11px] text-neutral-100"
                  >
                    <ChallengeThemeIcon index={idx} />
                    <span>
                      0{idx + 1} — {area}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Merged Analyst Note & Coaching Tip Footer Strip */}
            <p className="mt-4 border-t border-[#E11D2E]/25 pt-3 text-xs leading-relaxed text-neutral-300">
              <strong className="font-semibold text-white">Analyst note:</strong>{" "}
              Confirmed public repository owned by a Zephyr Cloud Platform
              Engineer (
              <a
                href={challengeDiscovery.ownerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[#D4B878] underline decoration-[#E11D2E]/50 underline-offset-2 hover:text-white transition-colors"
              >
                ryok90
              </a>
              ), though not guaranteed to be your exact assessment.{" "}
              <strong className="font-semibold text-white">
                Prepare for the 4 underlying engineering skills above rather than
                memorizing the repo.
              </strong>
            </p>
          </div>

          <div className="flex justify-start pt-1">
            <div
              role="tablist"
              aria-label="Report preview sections"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-neutral-800 bg-black p-1"
            >
              {tabs.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? "bg-white text-black font-semibold"
                        : "text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5 Dossier Intelligence Sections */}
        {showModules && (
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm sm:text-base font-semibold text-white">
                Company-Specific Report Structure
              </h3>
              <span className="font-mono text-[11px] text-neutral-500">
                Documented facts vs. inferred questions clearly labeled
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              {dataset.modules.map((mod) => (
                <DossierModule key={mod.number} module={mod} />
              ))}
            </div>
          </div>
        )}

        {/* Ranked Practice Questions */}
        {showQuestions && (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Ranked Practice Questions
                </h3>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Inferred practice questions prioritized from public challenge
                  scope and company engineering signals.
                </p>
              </div>
              <div
                aria-hidden="true"
                className="flex items-center gap-1 rounded-lg border border-neutral-800 bg-black p-1 text-[11px]"
              >
                <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-black">
                  Top 10
                </span>
                <span className="px-2 py-0.5 text-neutral-500">Top 25</span>
                <span className="px-2 py-0.5 text-neutral-500">Top 50</span>
              </div>
            </div>

            <ol className="space-y-2.5">
              {visibleQuestions.map((question) => (
                <DossierFinding key={question.rank} question={question} />
              ))}
            </ol>

            {dataset.questions.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllQuestions((prev) => !prev)}
                aria-expanded={showAllQuestions}
                className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-800/80 bg-neutral-950/60 px-4 py-3 text-left transition-colors hover:border-neutral-700 hover:bg-neutral-900/60 cursor-pointer"
              >
                <span className="text-xs sm:text-sm font-medium text-accent-brass">
                  {showAllQuestions
                    ? "Collapse to Top 3 questions ▴"
                    : `Show remaining ${dataset.questions.length - 3} Top-10 questions ▾`}
                </span>
                <span className="font-mono text-[11px] text-neutral-500">
                  Top 25 &amp; Top 50 unlocked in full reports
                </span>
              </button>
            )}

            {/* Glassdoor Source Integrity Notice */}
            <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-950/15 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-amber-300">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-amber-400"
                  />
                  <span>{glassdoorNotice.statusLabel}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  {glassdoorNotice.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-amber-200 hover:border-amber-400/60 hover:text-white transition-colors"
                    >
                      [{link.citeIndex}] {link.label} ↗
                    </a>
                  ))}
                </div>
              </div>
              <p className="mt-1.5 text-[11px] sm:text-xs leading-relaxed text-neutral-300">
                {glassdoorNotice.explanation}
              </p>
            </div>
          </div>
        )}

        {/* Source-Linked Evidence Trail */}
        {showSources && (
          <div className="border-t border-neutral-800/80 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-accent-brass">
                Source-Linked Evidence · Citations [1]–[{dataset.sources.length}]
              </h3>
              <span className="font-mono text-[11px] text-neutral-500">
                Click any source to inspect the public record
              </span>
            </div>
            <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {dataset.sources.map((src) => {
                const isExcluded =
                  src.verificationStatus === "unverified_excluded";
                const cardClasses = `flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
                  isExcluded
                    ? "border-amber-500/25 bg-amber-500/[0.04] hover:border-amber-400/50"
                    : "border-neutral-800/70 bg-neutral-950/60 hover:border-neutral-600"
                }`;

                const content = (
                  <>
                    <span
                      className={`inline-flex h-5 shrink-0 items-center justify-center rounded border px-1.5 font-mono text-[10px] font-semibold ${
                        isExcluded
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                          : "border-accent-brass/25 bg-accent-brass/10 text-accent-brass"
                      }`}
                    >
                      [{src.citeIndex}]
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-neutral-200 truncate">
                        {src.label} {src.url ? "↗" : ""}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-neutral-500 truncate">
                        {src.domain} · {src.kind}
                      </p>
                    </div>
                  </>
                );

                return (
                  <li key={src.citeIndex}>
                    {src.url ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cardClasses}
                      >
                        {content}
                      </a>
                    ) : (
                      <div className={cardClasses}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      {/* Illustrative Score & Grounding Disclosure */}
      <div className="border-t border-neutral-800/80 bg-black/80 px-5 py-3 sm:px-8">
        <p className="font-mono text-[11px] text-neutral-400 leading-relaxed">
          {dataset.disclosure}
        </p>
      </div>
    </DossierFrame>
  );
}
