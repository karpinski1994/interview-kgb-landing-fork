export interface NavItem {
  href: string;
  label: string;
  highlight?: boolean;
}

export const NAVIGATION: NavItem[] = [
  { href: "#sample-dossier", label: "Try it yourself!", highlight: true },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#testimonials", label: "Testimonials" },
  { href: "#faq", label: "FAQ" },
];

export const PRIMARY_CTA = {
  href: "#early-access",
  label: "Join Wave 2 Early Access",
};
