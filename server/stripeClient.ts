import Stripe from 'stripe';

function getCredentialsFromEnv() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;

  if (!secretKey || !publishableKey) {
    throw new Error('STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY environment variables are required');
  }

  return { secretKey, publishableKey };
}

export async function getUncachableStripeClient() {
  const { secretKey } = getCredentialsFromEnv();
  return new Stripe(secretKey, {
    apiVersion: '2024-06-20',
  });
}

export async function getStripePublishableKey() {
  const { publishableKey } = getCredentialsFromEnv();
  return publishableKey;
}

export async function getStripeSecretKey() {
  const { secretKey } = getCredentialsFromEnv();
  return secretKey;
}
