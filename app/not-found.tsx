import type { Metadata } from "next";
import Link from "next/link";
import { AgentWatermark } from "@/components/brand/agent-mark";
import { GridBackground } from "@/components/visual/grid-background";
import { NAVIGATION, PRIMARY_CTA } from "@/data/navigation";

export const metadata: Metadata = {
  title: "404 — Page Not Found",
  description:
    "The page you are looking for does not exist or may have been moved.",
  robots: {
    index: false,
    follow: false,
  },
};

const RECOVERY_LINKS = [
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#early-access", label: "Join Wave 2 Early Access" },
];

const FOOTER_LINKS = [
  { href: "/#the-dossier", label: "The Report" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#the-difference", label: "The Difference" },
  { href: "/#testimonials", label: "Testimonials" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#early-access", label: "Join Wave 2 Early Access" },
];

function toRootHref(href: string): string {
  return href.startsWith("#") ? `/${href}` : href;
}

function BrandEmblem() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="h-5 w-5 shrink-0 text-neutral-300 transition-colors group-hover:text-white"
    >
      <path d="M11.6 3L16 4.6L20.4 3L21.9 8.5H10.1L11.6 3Z" fill="currentColor" />
      <path d="M8.5 10.4H23.5L25.5 12.6H6.5L8.5 10.4Z" fill="currentColor" />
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
  );
}

export default function NotFound() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-neutral-800/80 bg-black/80 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link
              href="/"
              className="group flex items-center gap-2.5 text-white"
              title="Interview KGB"
            >
              <BrandEmblem />
              <span className="text-base font-semibold tracking-tight">
                Interview<span className="text-accent-crimson">KGB</span>
              </span>
              <span className="hidden sm:inline-flex items-center rounded border border-accent-brass/25 bg-accent-brass/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-accent-brass">
                Beta
              </span>
            </Link>

            <nav
              className="hidden md:flex items-center gap-7 text-xs font-medium"
              aria-label="Main navigation"
            >
              {NAVIGATION.map((item) => (
                <Link
                  key={item.href}
                  href={toRootHref(item.href)}
                  className={
                    item.highlight
                      ? "inline-flex items-center gap-1.5 rounded-full border border-accent-brass/35 bg-accent-brass/[0.07] px-3 py-1 text-xs font-semibold text-accent-brass transition-all hover:border-accent-brass/60 hover:bg-accent-brass/15 hover:text-[#EAD5A6]"
                      : "text-neutral-400 transition-colors hover:text-white focus-visible:text-white"
                  }
                >
                  <span>{item.label}</span>
                </Link>
              ))}
              <Link
                href={toRootHref(PRIMARY_CTA.href)}
                className="inline-flex items-center justify-center rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black shadow-sm transition-colors hover:bg-neutral-200"
              >
                {PRIMARY_CTA.label}
              </Link>
            </nav>

            <div className="flex items-center md:hidden">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black shadow-sm transition-colors hover:bg-neutral-200"
              >
                Homepage
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="relative flex flex-1 w-full items-center justify-center overflow-hidden bg-[#040504] py-24 sm:py-32">
        <GridBackground tone="crimson" size={64} withSpotlight />

        <div className="relative mx-auto w-full max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-accent-crimson/25 bg-[#080909] p-8 sm:p-12 shadow-[0_32px_100px_rgba(0,0,0,0.85)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-crimson/70 to-transparent"
            />

            <AgentWatermark className="absolute -right-12 -top-12 h-[300px] w-[300px] text-accent-brass opacity-[0.03]" />

            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent-brass/30 bg-accent-brass/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-brass">
                <span>Error 404</span>
                <span aria-hidden="true">&middot;</span>
                <span>File Not Found</span>
              </div>

              <p className="mt-6 font-mono text-6xl sm:text-7xl font-bold tracking-tight text-accent-crimson-light leading-none">
                404
              </p>

              <h1 className="heading-section mt-4 font-bold text-white">
                Page not found
              </h1>

              <p className="mt-4 max-w-xl text-base sm:text-lg text-neutral-300 leading-relaxed">
                The page you&apos;re looking for doesn&apos;t exist, has been
                moved, or the URL may be incorrect.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-accent-crimson/40 bg-accent-crimson px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-crimson-light"
                >
                  <span>Back to homepage</span>
                  <span aria-hidden="true">→</span>
                </Link>

                <Link
                  href="/#sample-dossier"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/70 px-5 py-3 text-sm font-medium text-neutral-200 transition-colors hover:border-neutral-700 hover:bg-neutral-900 hover:text-white"
                >
                  <span>Explore sample report</span>
                </Link>
              </div>

              <div className="mt-8 border-t border-neutral-800/80 pt-6">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                  Useful sections
                </p>
                <nav
                  aria-label="Helpful destinations"
                  className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-neutral-400"
                >
                  {RECOVERY_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-neutral-800/80 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-6">
              <Link href="/" className="group inline-flex items-center gap-2.5">
                <BrandEmblem />
                <span className="text-base font-semibold tracking-tight text-white">
                  Interview<span className="text-accent-crimson">KGB</span>
                </span>
              </Link>
              <p className="mt-3 text-sm font-medium text-neutral-300">
                Know what you&apos;re walking into. &mdash; Interview
                Intelligence for Software Engineers.
              </p>
              <p className="mt-3 max-w-md text-xs text-neutral-500 leading-relaxed">
                Wave 1 (50 free spots) filled in &lt;24 hours. Wave 2 Founding
                Access is now open.
              </p>
            </div>

            <div className="md:col-span-3">
              <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-accent-brass">
                Navigation
              </h2>
              <ul className="space-y-2 text-xs text-neutral-400">
                {FOOTER_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3">
              <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">
                Wave 2 Early Access
              </h2>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Wave 1 filled in &lt;24 hours. Reserve Wave 2 Founding Member
                pricing—pay-per-tokens, no subscriptions.
              </p>
              <Link
                href="/#early-access"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-neutral-200"
              >
                <span>Join Wave 2 Early Access</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-4 border-t border-neutral-800/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-xs text-neutral-500">
              &copy; 2026 Interview KGB. All rights reserved.
            </p>
            <div className="flex items-center gap-5 text-xs text-neutral-500">
              <Link
                href="/#early-access"
                className="hover:text-neutral-300 transition-colors"
              >
                Wave 2 Early Access
              </Link>
              <Link
                href="/#faq"
                className="hover:text-neutral-300 transition-colors"
              >
                FAQ &amp; Disclosures
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
