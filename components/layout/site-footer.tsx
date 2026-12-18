import { AnchorLink } from "@/components/ui/anchor-link";

const FOOTER_LINKS = [
  { href: "#the-dossier", label: "The Report" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#the-difference", label: "The Difference" },
  { href: "#testimonials", label: "Testimonials" },
  { href: "#faq", label: "FAQ" },
  { href: "#early-access", label: "Join Wave 2 Early Access" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-neutral-800/80 bg-[#050505]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <div className="flex items-center gap-2.5">
              <svg
                width="20"
                height="20"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
                className="h-5 w-5 shrink-0 text-neutral-300"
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
              <span className="text-base font-semibold tracking-tight text-white">
                Interview<span className="text-accent-crimson">KGB</span>
              </span>
            </div>
            <p className="mt-3 text-sm font-medium text-neutral-300">
              Know what you&apos;re walking into. &mdash; Interview Intelligence
              for Software Engineers.
            </p>
            <p className="mt-3 max-w-md text-xs text-neutral-500 leading-relaxed">
              Wave 1 (50 free spots) filled in &lt;24 hours. Wave 2 Founding
              Access is now open.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-accent-brass">
              Navigation
            </h3>
            <ul className="space-y-2 text-xs text-neutral-400">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <AnchorLink
                    href={link.href}
                    className="transition-colors hover:text-white"
                  >
                    {link.label}
                  </AnchorLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Wave 2 Early Access
            </h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Wave 1 filled in &lt;24 hours. Reserve Wave 2 Founding Member
              pricing—pay-per-tokens, no subscriptions.
            </p>
            <AnchorLink
              href="#early-access"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-neutral-200"
            >
              <span>Join Wave 2 Early Access</span>
              <span aria-hidden="true">→</span>
            </AnchorLink>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-neutral-800/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-xs text-neutral-500">
            &copy; 2026 Interview KGB. All rights reserved.
          </p>
          <div className="flex items-center gap-5 text-xs text-neutral-500">
            <AnchorLink
              href="#early-access"
              className="hover:text-neutral-300 transition-colors"
            >
              Wave 2 Early Access
            </AnchorLink>
            <AnchorLink
              href="#faq"
              className="hover:text-neutral-300 transition-colors"
            >
              FAQ &amp; Disclosures
            </AnchorLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
