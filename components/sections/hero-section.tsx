"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { AnchorLink } from "@/components/ui/anchor-link";
import { GridBackground } from "@/components/visual/grid-background";
import { ZephyrInvestigationDemo } from "@/components/dossier/zephyr-investigation-demo";
import { WalkthroughVideoModal } from "@/components/ui/walkthrough-video-modal";

export function HeroSection() {
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const walkthroughButtonRef = useRef<HTMLButtonElement>(null);

  const closeModal = useCallback(() => {
    setIsVideoOpen(false);
  }, []);

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-neutral-900 bg-[#030304] pt-7 pb-12 lg:pt-8 lg:pb-16"
    >
      {/* Atmospheric noir dossier backdrop — fixed-height so expanding the
          demo never zooms or shifts the artwork (anti-zoom anchor). */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-0 h-[780px] sm:h-[840px] lg:h-[900px] max-h-full overflow-hidden"
      >
        <Image
          src="/hero-background.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          quality={85}
          className="object-cover object-[center_35%] opacity-50 md:opacity-60 saturate-[0.82] contrast-[1.06]"
        />

        {/* Layer A — center-dimming elliptical scrim (desktop & tablet):
            deep recess behind headline/pill/demo, wings open to 0.28,
            extreme corners darken again to 0.65. */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 hidden bg-[radial-gradient(ellipse_72%_62%_at_50%_40%,rgba(3,3,4,0.90)_0%,rgba(3,3,4,0.86)_22%,rgba(3,3,4,0.74)_46%,rgba(3,3,4,0.28)_78%,rgba(3,3,4,0.65)_100%)] md:block"
        />

        {/* Layer C — mobile readability scrim (wings are cropped on narrow
            viewports, so apply a clean uniform wash instead). */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 bg-[#030304]/75 md:hidden"
        />

        {/* Layer B — restrained crimson / brass wing highlights over the
            left intelligence map and right filing-cabinet agent. */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 hidden bg-[radial-gradient(circle_at_14%_48%,rgba(225,29,46,0.35)_0%,transparent_34%),radial-gradient(circle_at_86%_46%,rgba(212,184,120,0.35)_0%,transparent_34%)] opacity-30 mix-blend-soft-light md:block"
        />

        {/* Layer D — top fade so the sticky navbar stays glare-free. */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#030304]/90 via-[#030304]/45 to-transparent"
        />

        {/* Layer D — bottom fade matched exactly to Section 01 (#030304)
            for a zero-seam transition in both idle and expanded states. */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#030304] via-[#030304]/85 to-transparent sm:h-56"
        />
      </div>

      <GridBackground tone="crimson" size={64} />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center text-center">
          {/* Main Headline */}
          <h1 className="max-w-4xl text-balance text-[clamp(2rem,3.6vw,3.25rem)] font-bold leading-[1.06] tracking-[-0.035em] text-white">
            You don&apos;t need to learn 500 interview questions.{" "}
            <span className="text-accent-crimson-light">You need the right 25.</span>
          </h1>

          {/* Subheadline */}
          <p className="mt-3.5 max-w-2xl text-sm sm:text-base leading-relaxed text-neutral-300">
            Stop guessing what your next interview will cover. Our agents go
            undercover in the company&rsquo;s digital footprint, extract
            intelligence from candidate reports, and identify the questions most
            likely to appear in your interview interrogation.
          </p>

          {/* Compact Action Row */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <AnchorLink
              href="#early-access"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/70 px-5 py-2.5 text-sm font-semibold text-neutral-200 transition-colors hover:border-neutral-700 hover:bg-neutral-900 hover:text-white"
            >
              <span>Join Wave 2 Early Access</span>
              <span aria-hidden="true">→</span>
            </AnchorLink>
            <button
              ref={walkthroughButtonRef}
              type="button"
              onClick={() => setIsVideoOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/70 px-5 py-2.5 text-sm font-semibold text-neutral-200 transition-colors hover:border-neutral-700 hover:bg-neutral-900 hover:text-white cursor-pointer"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-3.5 w-3.5 text-accent-brass"
              >
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
              <span>Watch Walkthrough</span>
            </button>
          </div>

          {/* Supporting Beta Scarcity Statement */}
          <p className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-accent-brass/30 bg-accent-brass/10 px-3.5 py-1 font-mono text-[11px] font-medium text-accent-brass">
            <span className="relative inline-flex h-2 w-2 shrink-0">
              <span
                aria-hidden="true"
                className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-brass opacity-60 motion-reduce:animate-none"
              />
              <span
                aria-hidden="true"
                className="relative inline-flex h-2 w-2 rounded-full bg-accent-brass"
              />
            </span>
            <span>
              Wave 1 (50 free spots) filled in &lt;24 hours. Join Wave 2 for
              pay-per-tokens founding pricing (no subscriptions).
            </span>
          </p>

          {/* Product-First Interactive Demo Above the Fold */}
          <div
            id="sample-dossier"
            className="relative mt-7 w-full max-w-5xl scroll-mt-24 text-left"
          >
            {/* Focused radial Noir Crimson spotlight bloom lifting the demo off the black canvas */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-6 -top-8 -bottom-10 -z-10 rounded-[36px] bg-[radial-gradient(ellipse_78%_72%_at_50%_54%,rgba(225,29,46,0.22),rgba(225,29,46,0.08)_46%,transparent_76%)] blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 -top-2 bottom-0 -z-10 rounded-3xl bg-[radial-gradient(ellipse_62%_60%_at_50%_50%,rgba(239,35,60,0.14),transparent_72%)] blur-xl"
            />
            <ZephyrInvestigationDemo />
          </div>

          {/* Lightweight above-the-fold social proof trigger */}
          <AnchorLink
            href="#field-proof"
            className="group mt-5 inline-flex items-center gap-2.5 rounded-full border border-neutral-800/90 bg-neutral-950/85 px-4 py-1.5 text-xs text-neutral-300 transition-all hover:border-accent-brass/45 hover:bg-neutral-900 hover:text-white"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-accent-crimson/50 bg-accent-crimson/15 text-accent-brass transition-transform group-hover:scale-105"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-2.5 w-2.5 translate-x-[0.5px]"
              >
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            </span>
            <span>
              <span className="font-semibold text-white">
                &ldquo;80% was exactly as we found&rdquo;
              </span>
              <span className="hidden sm:inline text-neutral-400">
                {" "}
                · Watch 3 real engineer opinions
              </span>
            </span>
            <span
              aria-hidden="true"
              className="font-mono text-[11px] text-accent-brass"
            >
              ↓
            </span>
          </AnchorLink>
        </div>
      </div>

      {/* Accessible Walkthrough Video Modal (shared Vimeo player) */}
      <WalkthroughVideoModal
        isOpen={isVideoOpen}
        onClose={closeModal}
        triggerRef={walkthroughButtonRef}
      />
    </section>
  );
}
