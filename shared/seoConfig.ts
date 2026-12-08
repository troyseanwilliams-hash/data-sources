import { PRICING_FAQS, PRICING_PLANS } from "./pricingConfig";

export const SEO_SITE_ORIGIN = "https://glidepathway.com";

export const HOME_SEO = {
  title: "GlidePathway: Retirement Planning and Net Worth Tracking",
  description:
    "Track your assets, debts, and investments, and project a retirement glidepath with GlidePathway.",
} as const;

export const PRICING_SEO = {
  title: "Pricing | GlidePathway",
  description: `Compare GlidePathway Free, Plus ($${PRICING_PLANS.plus.monthlyPrice}/mo), and Pro ($${PRICING_PLANS.pro.monthlyPrice}/mo) plans for net worth tracking and retirement planning.`,
} as const;

const PRIVATE_ROUTE_TITLES: Record<string, string> = {
  "/login": "Sign In | GlidePathway",
  "/register": "Create Account | GlidePathway",
  "/forgot-password": "Forgot Password | GlidePathway",
  "/reset-password": "Reset Password | GlidePathway",
  "/welcome": "Welcome | GlidePathway",
  "/intake": "Retirement Planner | GlidePathway",
  "/dashboard": "Dashboard | GlidePathway",
  "/assets": "Assets | GlidePathway",
  "/debts": "Debts | GlidePathway",
  "/subscriptions": "Subscriptions | GlidePathway",
  "/insights": "Retirement Insights | GlidePathway",
  "/portfolio": "Portfolio | GlidePathway",
  "/goals": "Goals | GlidePathway",
  "/profile": "Profile | GlidePathway",
  "/signals": "Signals | GlidePathway",
};

export interface RouteSeoData {
  title: string;
  description: string;
  canonical: string;
  robots: "index, follow" | "noindex, nofollow";
  structuredData?: Record<string, unknown>;
}

export function getRouteSeoData(pathname: string, isAuthenticated = false): RouteSeoData {
  const path = pathname.split("?")[0].split("#")[0] || "/";
  const canonical = `${SEO_SITE_ORIGIN}${path}`;

  if (path === "/" && !isAuthenticated) {
    return {
      ...HOME_SEO,
      canonical: `${SEO_SITE_ORIGIN}/`,
      robots: "index, follow",
      structuredData: getStructuredData("/"),
    };
  }

  if (path === "/" && isAuthenticated) {
    return {
      title: "Dashboard | GlidePathway",
      description: "Your GlidePathway net worth and retirement planning dashboard.",
      canonical,
      robots: "noindex, nofollow",
    };
  }

  if (path === "/pricing") {
    return {
      ...PRICING_SEO,
      canonical: `${SEO_SITE_ORIGIN}/pricing`,
      robots: "index, follow",
      structuredData: getStructuredData("/pricing"),
    };
  }

  return {
    title: PRIVATE_ROUTE_TITLES[path] ?? "Page Not Found | GlidePathway",
    description: "GlidePathway account and financial planning tools.",
    canonical,
    robots: "noindex, nofollow",
  };
}

export function getStructuredData(pathname: string): Record<string, unknown> | undefined {
  if (pathname === "/") {
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          "@id": `${SEO_SITE_ORIGIN}/#organization`,
          name: "GlidePathway",
          url: `${SEO_SITE_ORIGIN}/`,
          logo: `${SEO_SITE_ORIGIN}/favicon.png`,
        },
        {
          "@type": "WebSite",
          "@id": `${SEO_SITE_ORIGIN}/#website`,
          name: "GlidePathway",
          url: `${SEO_SITE_ORIGIN}/`,
          publisher: { "@id": `${SEO_SITE_ORIGIN}/#organization` },
        },
      ],
    };
  }

  if (pathname === "/pricing") {
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "SoftwareApplication",
          name: "GlidePathway",
          applicationCategory: "FinanceApplication",
          operatingSystem: "Web",
          offers: Object.values(PRICING_PLANS).map((plan) => ({
            "@type": "Offer",
            name: plan.name,
            price: String(plan.monthlyPrice),
            priceCurrency: "USD",
            description:
              plan.monthlyPrice === 0 ? "Free plan" : `Billed monthly at $${plan.monthlyPrice}/month`,
            ...(plan.monthlyPrice === 0
              ? {}
              : {
                  priceSpecification: {
                    "@type": "UnitPriceSpecification",
                    price: String(plan.monthlyPrice),
                    priceCurrency: "USD",
                    unitText: "month",
                    billingDuration: "P1M",
                  },
                }),
          })),
        },
        {
          "@type": "FAQPage",
          mainEntity: PRICING_FAQS.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: { "@type": "Answer", text: faq.a },
          })),
        },
      ],
    };
  }

  return undefined;
}
