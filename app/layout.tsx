import type { Metadata } from "next";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { Caveat, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const caveat = Caveat({
  variable: "--font-handwritten",
  subsets: ["latin"],
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: {
    template: "%s | Interview KGB",
    default: "Interview KGB — Interview Intelligence for Software Engineers",
  },
  description:
    "AI-powered interview intelligence for experienced software engineers. Turn company research and candidate-reported experiences into ranked interview briefings. Wave 1 (50 free spots) filled in <24h—join Wave 2 for pay-per-tokens founding pricing.",
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Interview KGB",
    title: "Interview KGB — Interview Intelligence for Software Engineers",
    description:
      "AI-powered interview intelligence for experienced software engineers. Turn company research and candidate-reported experiences into ranked interview briefings. Wave 1 (50 free spots) filled in <24h—join Wave 2 for pay-per-tokens founding pricing.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col selection:bg-[#E11D2E] selection:text-white">
        <div aria-hidden="true" className="noir-film-grain" />
        {children}
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
