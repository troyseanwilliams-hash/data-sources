/**
 * Seeds Plus and Pro products + monthly/annual prices in Stripe.
 *
 * Idempotent — checks for existing products and prices before creating.
 * Run with:  npx tsx scripts/seed-stripe-products.ts
 *
 * Pricing (matches /pricing page):
 *   Plus  $9 /mo   • $84  /yr  ($7  effective monthly)
 *   Pro   $29/mo   • $264 /yr  ($22 effective monthly)
 *
 * Each product has metadata { tier: "plus" | "pro" } and each price has
 * metadata { tier, interval } so the app's getStripeTier() can resolve the
 * tier from a synced subscription via product metadata.
 */
import { getUncachableStripeClient } from "../server/stripeClient";

type Plan = {
  tier: "plus" | "pro";
  name: string;
  description: string;
  monthly: number; // cents
  annual: number;  // cents
};

const PLANS: Plan[] = [
  {
    tier: "plus",
    name: "GlidePathway Plus",
    description: "AI-powered analysis for smarter retirement decisions.",
    monthly: 900,
    annual: 8400,
  },
  {
    tier: "pro",
    name: "GlidePathway Pro",
    description: "Full-spectrum retirement planning power for serious planners.",
    monthly: 2900,
    annual: 26400,
  },
];

async function ensureProduct(stripe: any, plan: Plan) {
  // Stripe product search uses `metadata['tier']:'plus'` syntax
  const existing = await stripe.products.search({
    query: `active:'true' AND metadata['tier']:'${plan.tier}'`,
  });
  if (existing.data.length > 0) {
    console.log(`✓ Product exists: ${plan.name} (${existing.data[0].id})`);
    return existing.data[0];
  }
  const product = await stripe.products.create({
    name: plan.name,
    description: plan.description,
    metadata: { tier: plan.tier },
  });
  console.log(`+ Created product: ${product.name} (${product.id})`);
  return product;
}

async function ensurePrice(
  stripe: any,
  productId: string,
  amount: number,
  interval: "month" | "year",
  tier: "plus" | "pro",
) {
  // List existing active prices for this product and match by amount + interval
  const prices = await stripe.prices.list({ product: productId, active: true, limit: 100 });
  const match = prices.data.find(
    (p: any) =>
      p.unit_amount === amount &&
      p.currency === "usd" &&
      p.recurring?.interval === interval,
  );
  if (match) {
    console.log(`  ✓ Price exists: $${(amount / 100).toFixed(2)}/${interval} (${match.id})`);
    return match as any;
  }
  const price = await stripe.prices.create({
    product: productId,
    unit_amount: amount,
    currency: "usd",
    recurring: { interval },
    metadata: { tier, interval },
  });
  console.log(`  + Created price: $${(amount / 100).toFixed(2)}/${interval} (${price.id})`);
  return price;
}

async function main() {
  const stripe = await getUncachableStripeClient();
  console.log("Seeding Stripe products + prices…\n");

  const envVars: string[] = [];

  for (const plan of PLANS) {
    const product = await ensureProduct(stripe, plan);
    const monthly = await ensurePrice(stripe, product.id, plan.monthly, "month", plan.tier);
    const annual  = await ensurePrice(stripe, product.id, plan.annual,  "year",  plan.tier);
    const prefix = plan.tier.toUpperCase();
    envVars.push(`STRIPE_PRICE_${prefix}_MONTHLY=${monthly.id}`);
    envVars.push(`STRIPE_PRICE_${prefix}_ANNUAL=${annual.id}`);
    console.log("");
  }

  console.log("✓ Seed complete.\n");
  console.log("Add these environment variables to your deployment:\n");
  envVars.forEach(v => console.log(`  ${v}`));
  console.log("\nThen register your webhook in the Stripe dashboard:");
  console.log("  Endpoint URL: https://<your-domain>/api/stripe/webhook");
  console.log("  Events: customer.subscription.created, customer.subscription.updated, customer.subscription.deleted");
  console.log("\nSet the signing secret as: STRIPE_WEBHOOK_SECRET=whsec_...");
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
