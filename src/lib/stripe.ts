let stripeInstance: import("stripe").default | null = null;

export async function getStripeServer() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (stripeInstance) return stripeInstance;
  try {
    const Stripe = (await import("stripe")).default;
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY);
    return stripeInstance;
  } catch {
    return null;
  }
}
