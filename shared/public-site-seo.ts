export interface PublicFaq {
  question: string;
  answer: string;
}

export interface PublicPageSeo {
  title: string;
  description: string;
  path: string;
  faqs?: PublicFaq[];
}

export const PUBLIC_SITE_ORIGIN = "https://glidepathway.com";

export const PUBLIC_PAGE_SEO: Record<string, PublicPageSeo> = {
  "/": {
    path: "/",
    title: "Free Retirement & Money Calculators | GlidePathway",
    description:
      "Explore free retirement, 401(k), compound-growth, withdrawal, and savings-goal calculators. Private, clear estimates with no account required.",
  },
  "/retirement-savings-projection": {
    path: "/retirement-savings-projection",
    title: "Retirement Savings Projection Calculator | GlidePathway",
    description:
      "Project retirement savings from your starting balance, monthly contributions, return assumption, inflation, and time horizon. Free and private.",
    faqs: [
      {
        question: "How does this retirement savings projection work?",
        answer:
          "It compounds an opening balance and end-of-month contributions using the return rate you enter, then compares the nominal result with an inflation-adjusted estimate.",
      },
      {
        question: "Does the estimate guarantee what my account will earn?",
        answer:
          "No. Returns vary, and the calculator does not model taxes, fees, market volatility, or any specific investment.",
      },
      {
        question: "Are my calculator inputs saved?",
        answer:
          "No. The projection runs in your browser. GlidePathway does not send or save the financial values you enter here.",
      },
    ],
  },
  "/safe-withdrawal": {
    path: "/safe-withdrawal",
    title: "Retirement Withdrawal & Savings Runway Calculator | GlidePathway",
    description:
      "Estimate how long retirement savings may last under your withdrawal, investment-return, and inflation assumptions. Free, private calculator.",
    faqs: [
      {
        question: "Does this calculator tell me a safe withdrawal rate?",
        answer:
          "It shows your starting withdrawal as a percentage of savings and estimates a portfolio runway under the assumptions you choose. It does not determine a universally safe rate.",
      },
      {
        question: "Are withdrawals adjusted for inflation?",
        answer:
          "Yes. The estimate increases the monthly withdrawal over time using the annual inflation assumption entered in the calculator.",
      },
      {
        question: "Does the estimate include Social Security or taxes?",
        answer:
          "No. It models only the starting portfolio balance, withdrawals, investment return, and inflation. Add other income and taxes separately in your planning.",
      },
    ],
  },
  "/compound-growth": {
    path: "/compound-growth",
    title: "Compound Growth Calculator | GlidePathway",
    description:
      "See how an opening balance and recurring monthly deposits could grow over time, with optional inflation adjustment. Free and private.",
    faqs: [
      {
        question: "What does compound growth mean?",
        answer:
          "Compound growth means later returns are calculated on both the original balance and earlier growth that remains invested.",
      },
      {
        question: "How are monthly deposits handled?",
        answer:
          "This calculator assumes each monthly deposit is added at the end of the month, then compounds at the monthly equivalent of the annual return assumption.",
      },
      {
        question: "Are fees and taxes included?",
        answer:
          "No. The estimate is before taxes, account fees, and investment expenses, and actual returns may differ from the assumption you enter.",
      },
    ],
  },
  "/401k-match": {
    path: "/401k-match",
    title: "401(k) Contribution & Employer Match Calculator | GlidePathway",
    description:
      "Estimate employee contributions, employer matching, and long-term 401(k) growth using your salary and plan terms. No IRS limit is prefilled.",
    faqs: [
      {
        question: "How is the employer match estimated?",
        answer:
          "The calculator applies the match rate you enter to eligible salary contributions, up to the plan's matching cap that you enter. Check your plan documents for the actual formula.",
      },
      {
        question: "Does this calculator include the IRS annual contribution limit?",
        answer:
          "No annual IRS limit is prefilled or enforced. Contribution limits can change by tax year; verify the current figure and eligibility rules directly with the IRS.",
      },
      {
        question: "Are taxes, vesting, and fees included?",
        answer:
          "No. This is a growth illustration. It does not model tax treatment, vesting schedules, plan fees, or investment-specific results.",
      },
    ],
  },
  "/savings-goal": {
    path: "/savings-goal",
    title: "Savings Goal & Emergency Fund Calculator | GlidePathway",
    description:
      "Estimate how long it may take to reach a savings target or emergency-fund goal from your current balance and monthly savings.",
    faqs: [
      {
        question: "How is an emergency-fund target calculated?",
        answer:
          "Enter monthly essential expenses and the number of months you want to cover. The calculator multiplies those inputs to create a target; it does not prescribe a required amount.",
      },
      {
        question: "Can I use this for a different savings goal?",
        answer:
          "Yes. Choose the savings-goal option and enter a target amount. The calculator projects progress using your monthly savings, return, and inflation assumptions.",
      },
      {
        question: "Are my savings amounts saved or sent?",
        answer:
          "No. The calculation runs in your browser, and the entered financial values are not sent to GlidePathway or saved by this tool.",
      },
    ],
  },
  "/about": {
    path: "/about",
    title: "About GlidePathway | Free Money and Retirement Tools",
    description:
      "Learn about GlidePathway's free, transparent retirement and money calculators and the editorial principles behind them.",
  },
  "/privacy": {
    path: "/privacy",
    title: "Privacy | GlidePathway",
    description:
      "Learn how GlidePathway handles public calculator inputs, site analytics, advertising placeholders, and signed-in app data.",
  },
  "/disclaimer": {
    path: "/disclaimer",
    title: "Educational Disclaimer | GlidePathway",
    description:
      "Read GlidePathway's educational-use disclaimer for retirement projections and financial calculators.",
  },
  "/contact": {
    path: "/contact",
    title: "Contact GlidePathway",
    description:
      "Contact GlidePathway about its public calculators or the signed-in net-worth and retirement-glidepath app.",
  },
};

export function normalizePublicPath(pathname: string): string {
  if (pathname === "/") return "/";
  const withoutTrailingSlash = pathname.replace(/\/+$/, "");
  return withoutTrailingSlash || "/";
}

export function getPublicPageSeo(pathname: string): PublicPageSeo | undefined {
  return PUBLIC_PAGE_SEO[normalizePublicPath(pathname)];
}

export function getPublicCanonical(pathname: string): string {
  const page = getPublicPageSeo(pathname);
  return `${PUBLIC_SITE_ORIGIN}${page?.path ?? normalizePublicPath(pathname)}`;
}

export function getPublicStructuredData(pathname: string) {
  const page = getPublicPageSeo(pathname);
  if (!page) return null;

  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebApplication",
      "@id": `${PUBLIC_SITE_ORIGIN}/#calculator-hub`,
      name: "GlidePathway Free Retirement and Money Calculators",
      url: PUBLIC_SITE_ORIGIN,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ];

  if (page.path === "/") {
    graph.push({
      "@type": "WebSite",
      "@id": `${PUBLIC_SITE_ORIGIN}/#website`,
      name: "GlidePathway",
      url: PUBLIC_SITE_ORIGIN,
    });
  }

  if (page.faqs?.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: page.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderPublicSeoHead(pathname: string): string | null {
  const page = getPublicPageSeo(pathname);
  if (!page) return null;
  const canonical = getPublicCanonical(pathname);
  const structuredData = JSON.stringify(getPublicStructuredData(pathname)).replace(
    /</g,
    "\\u003c",
  );
  return [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<meta name="robots" content="index, follow" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:site_name" content="GlidePathway" />`,
    `<meta property="og:image" content="${PUBLIC_SITE_ORIGIN}/favicon.png" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    `<script id="public-site-structured-data" type="application/ld+json">${structuredData}</script>`,
  ].join("\n    ");
}

export function injectPublicSeoIntoHtml(html: string, pathname: string): string {
  const tags = renderPublicSeoHead(pathname);
  if (!tags) return html;
  const withoutExistingSeo = html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(
      /<meta\b(?=[^>]*(?:name|property)=["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'])[^>]*>/gi,
      "",
    )
    .replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/gi, "")
    .replace(
      /<script\b(?=[^>]*id=["']public-site-structured-data["'])[^>]*>[\s\S]*?<\/script>/gi,
      "",
    );
  return withoutExistingSeo.replace("</head>", `    ${tags}\n  </head>`);
}
