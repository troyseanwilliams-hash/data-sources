export const PRICING_PLANS = {
  free: { id: "free", name: "Free", monthlyPrice: 0, annualEquivalent: 0 },
  plus: { id: "plus", name: "Plus", monthlyPrice: 9, annualEquivalent: 7 },
  pro: { id: "pro", name: "Pro", monthlyPrice: 29, annualEquivalent: 22 },
} as const;

export const PRICING_FAQS = [
  { q: "Can I switch plans at any time?", a: "Yes — upgrade or downgrade any time. New features activate immediately on upgrade. On downgrade, access continues through the billing period." },
  { q: "Is my financial data secure?", a: "All data is encrypted in transit and at rest. GlidePathway never sells your data or shares it with advertisers." },
  { q: "What payment methods are accepted?", a: "All major credit and debit cards via Stripe. No contracts — cancel any time." },
  { q: "Does the Free plan have limits?", a: "Free users get 1 portfolio with up to 10 holdings. AI features, advanced planning, and Pro tools require a paid plan." },
  { q: "How accurate are the projections?", a: "Projections use your entered assumptions (return rate, inflation, contribution). Monte Carlo adds realistic volatility. All numbers are estimates — not guaranteed outcomes." },
  { q: "Is this financial advice?", a: "No. GlidePathway is an educational planning tool. All projections and AI insights are informational only. Consult a licensed financial advisor for personalized guidance." },
] as const;
