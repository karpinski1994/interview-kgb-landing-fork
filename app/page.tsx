import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { HeroSection } from "@/components/sections/hero-section";
import { FieldProofSection } from "@/components/sections/field-proof-section";
import { ProblemSection } from "@/components/sections/problem-section";
import { SunTzuQuoteSection } from "@/components/sections/sun-tzu-quote-section";
import { MiniKgbInvestigationRoadmap } from "@/components/sections/mini-kgb-investigation-roadmap";
import { DossierSection } from "@/components/sections/dossier-section";
import { ComparisonSection } from "@/components/sections/comparison-section";
import { TestimonialsSection } from "@/components/sections/testimonials-section";
import { AudienceSection } from "@/components/sections/audience-section";
import { EarlyAccessSection } from "@/components/sections/early-access-section";
import { FAQSection } from "@/components/sections/faq-section";

export const metadata: Metadata = {
  title: "Interview KGB — Interview Intelligence for Software Engineers",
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

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 w-full">
        <HeroSection />
        <FieldProofSection />
        <DossierSection />
        <ComparisonSection />
        <SunTzuQuoteSection />
        <MiniKgbInvestigationRoadmap />
        <ProblemSection />
        <AudienceSection />
        <TestimonialsSection />
        <EarlyAccessSection />
        <FAQSection />
      </main>
      <SiteFooter />
    </>
  );
}
