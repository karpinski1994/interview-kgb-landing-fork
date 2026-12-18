"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { GridBackground } from "@/components/visual/grid-background";
import { Reveal } from "@/components/ui/reveal";
import { getFieldProofVimeoUrl } from "@/lib/vimeo";

const FIELD_QUOTES = [
  {
    tag: "80% Exact Overlap",
    quote: "80% was exactly as we found.",
    detail:
      "Direct match between pre-interview research and actual interview questions.",
    accent: "brass" as const,
  },
  {
    tag: "Full Coverage",
    quote: "Basically everything.",
    detail:
      "Reported coverage of the questions that actually came up in the room.",
    accent: "crimson" as const,
  },
];

/**
 * Compact, high-trust 9:16 social-proof block placed directly below the Hero
 * interactive demo. Combines scannable pull-quotes on the left with a lazy
 * click-to-play vertical Vimeo embed backed by a real video frame poster on
 * the right (zero Vimeo requests on initial page load and zero player.js).
 */
export function FieldProofSection() {
  const [isPlaying, setIsPlaying] = useState(false);

  const playbackUrl = isPlaying ? getFieldProofVimeoUrl() : null;

  const startPlayback = useCallback(() => {
    setIsPlaying(true);
  }, []);

  return (
    <Reveal
      id="field-proof"
      className="relative overflow-x-clip border-b border-neutral-900 bg-[#040406] py-14 sm:py-16 lg:py-20 scroll-mt-20"
    >
      <GridBackground tone="brass" size={64} />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left column: Scannable accuracy proof & quotes */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-brass/30 bg-accent-brass/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-brass">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent-brass"
              />
              <span>Field Verification · 3 Engineer Opinions</span>
            </div>

            <h2 className="heading-section mt-4 font-bold text-white">
              Does the research actually match{" "}
              <span className="text-accent-crimson-light">
                real interview questions?
              </span>
            </h2>

            <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-neutral-300">
              We asked engineers how many of their actual interview questions
              were covered by our preparation research. Watch their unscripted
              answers directly.
            </p>

            {/* Scannable pull-quote cards for non-video watchers */}
            <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
              {FIELD_QUOTES.map((item) => (
                <div
                  key={item.tag}
                  className="relative overflow-hidden rounded-xl border border-neutral-800/90 bg-neutral-950/90 p-4 transition-colors hover:border-neutral-700/90"
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${
                      item.accent === "crimson"
                        ? "via-accent-crimson/55"
                        : "via-accent-brass/55"
                    } to-transparent`}
                  />
                  <p
                    className={`font-mono text-[10px] font-semibold uppercase tracking-[0.16em] ${
                      item.accent === "crimson"
                        ? "text-accent-crimson-light"
                        : "text-accent-brass"
                    }`}
                  >
                    {item.tag}
                  </p>
                  <blockquote className="mt-2 text-base sm:text-lg font-semibold leading-snug tracking-tight text-white">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-5 font-mono text-[11px] text-neutral-500">
              Unscripted reactions from 3 engineers asked how many of their real
              interview questions were covered.
            </p>
          </div>

          {/* Right column: Clean vertical 9:16 click-to-play video card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[272px] sm:max-w-[296px]">
              {/* Subtle obsidian/crimson ambient lift */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] bg-[radial-gradient(ellipse_70%_70%_at_50%_50%,rgba(225,29,46,0.16),transparent_72%)] blur-xl"
              />

              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-neutral-800/90 bg-black shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
                {isPlaying && playbackUrl ? (
                  <iframe
                    src={playbackUrl}
                    title="3 opinions — Interview KGB"
                    allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="eager"
                    className="block h-full w-full border-0 bg-black"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={startPlayback}
                    aria-label="Play 3 engineer opinions video"
                    className="group relative block h-full w-full overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-brass"
                  >
                    <Image
                      src="/field-proof-poster.jpg"
                      alt="Engineer sharing real interview question overlap in the 3 opinions video"
                      fill
                      sizes="(max-width: 640px) 272px, 296px"
                      quality={85}
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    />

                    {/* Subtle dark scrim for play button legibility without hiding the video frame */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/20 to-black/30 transition-opacity duration-300 group-hover:opacity-80"
                    />

                    {/* Central Play Button */}
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-16 w-16 items-center justify-center rounded-full border border-accent-crimson/70 bg-black/80 shadow-[0_0_40px_rgba(0,0,0,0.75),0_0_32px_rgba(225,29,46,0.35)] backdrop-blur-xs transition-all duration-300 group-hover:scale-105 group-hover:border-accent-crimson-light group-hover:bg-black/90">
                        <svg
                          className="h-6 w-6 translate-x-0.5 text-accent-brass transition-transform duration-300 group-hover:scale-110"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <polygon points="6 4 20 12 6 20 6 4" />
                        </svg>
                      </span>
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}
