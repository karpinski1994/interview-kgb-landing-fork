"use client";

import { useState } from "react";
import { AnchorLink } from "@/components/ui/anchor-link";
import { NAVIGATION, PRIMARY_CTA } from "@/data/navigation";

export function SiteHeader() {
  const [isOpen, setIsOpen] = useState(false);

  const closeMenu = () => setIsOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-800/80 bg-black/80 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <AnchorLink
            href="#hero"
            className="group flex items-center gap-2.5 text-white"
            title="Interview KGB"
            onClick={closeMenu}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-neutral-300 transition-colors group-hover:text-white"
            >
              <path
                d="M11.6 3L16 4.6L20.4 3L21.9 8.5H10.1L11.6 3Z"
                fill="currentColor"
              />
              <path
                d="M8.5 10.4H23.5L25.5 12.6H6.5L8.5 10.4Z"
                fill="currentColor"
              />
              <path
                d="M10.6 14.2H21.4L20.6 17.1H17.2L16.6 15.2H15.4L14.8 17.1H11.4L10.6 14.2Z"
                fill="currentColor"
              />
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M7.4 15.2L16 22L24.6 15.2L22.6 22L27.8 23.8L28.8 29H3.2L4.2 23.8L9.4 22L7.4 15.2ZM16 23.2L17.1 25L16 27.6L14.9 25L16 23.2Z"
                fill="currentColor"
              />
            </svg>
            <span className="text-base font-semibold tracking-tight">
              Interview<span className="text-accent-crimson">KGB</span>
            </span>
            <span className="hidden sm:inline-flex items-center rounded border border-accent-brass/25 bg-accent-brass/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-accent-brass">
              Beta
            </span>
          </AnchorLink>

          <nav
            className="hidden md:flex items-center gap-7 text-xs font-medium"
            aria-label="Main navigation"
          >
            {NAVIGATION.map((item) => (
              <AnchorLink
                key={item.href}
                href={item.href}
                className={
                  item.highlight
                    ? "inline-flex items-center gap-1.5 rounded-full border border-accent-brass/35 bg-accent-brass/[0.07] px-3 py-1 text-xs font-semibold text-accent-brass transition-all hover:border-accent-brass/60 hover:bg-accent-brass/15 hover:text-[#EAD5A6]"
                    : "text-neutral-400 transition-colors hover:text-white focus-visible:text-white"
                }
                onClick={closeMenu}
              >
                {item.highlight && (
                  <span className="relative inline-flex h-1.5 w-1.5 shrink-0">
                    <span
                      aria-hidden="true"
                      className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-brass opacity-60 motion-reduce:animate-none"
                    />
                    <span
                      aria-hidden="true"
                      className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-brass"
                    />
                  </span>
                )}
                <span>{item.label}</span>
              </AnchorLink>
            ))}
            <AnchorLink
              href={PRIMARY_CTA.href}
              className="inline-flex items-center justify-center rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black shadow-sm transition-colors hover:bg-neutral-200"
              onClick={closeMenu}
            >
              {PRIMARY_CTA.label}
            </AnchorLink>
          </nav>

          <div className="flex items-center gap-3 md:hidden">
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-800 bg-neutral-900/60 text-neutral-200 hover:border-neutral-700 hover:text-white"
              aria-label={isOpen ? "Close main menu" : "Open main menu"}
              aria-expanded={isOpen}
              onClick={() => setIsOpen((prev) => !prev)}
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {isOpen ? (
                  <path d="M18 6L6 18M6 6l12 12" />
                ) : (
                  <path d="M3 12h18M3 6h18M3 18h18" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {isOpen && (
        <div className="md:hidden border-t border-neutral-800/80 bg-black/95">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 space-y-1.5">
            {NAVIGATION.map((item) => (
              <AnchorLink
                key={item.href}
                href={item.href}
                className={
                  item.highlight
                    ? "flex items-center gap-2 rounded-lg border border-accent-brass/30 bg-accent-brass/[0.07] px-3 py-2.5 text-sm font-semibold text-accent-brass transition-colors hover:border-accent-brass/55 hover:bg-accent-brass/15"
                    : "block rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-300 hover:bg-neutral-900 hover:text-white transition-colors"
                }
                onClick={closeMenu}
              >
                {item.highlight && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-accent-brass shadow-[0_0_8px_rgba(212,184,120,0.6)]"
                  />
                )}
                <span>{item.label}</span>
              </AnchorLink>
            ))}
            <div className="pt-2">
              <AnchorLink
                href={PRIMARY_CTA.href}
                className="block rounded-lg bg-white py-2.5 text-center text-sm font-semibold text-black hover:bg-neutral-200 transition-colors"
                onClick={closeMenu}
              >
                {PRIMARY_CTA.label}
              </AnchorLink>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
