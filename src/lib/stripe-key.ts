// Pure, server-only-by-use helper that picks which Stripe secret a runtime may use.
// Never logs or returns key text in errors.
export type StripeKeyEnv = { STRIPE_SECRET_KEY?: string | undefined; STRIPE_TEST_SECRET_KEY?: string | undefined };

const TEST_KEY = /^(sk|rk)_test_/;

export function selectStripeSecret(preview: boolean, env: StripeKeyEnv): { key: string; mode: "live" | "test" } {
  if (preview) {
    const key = env.STRIPE_TEST_SECRET_KEY;
    if (!key) throw new Error("Stripe is disabled in preview: STRIPE_TEST_SECRET_KEY is not configured");
    if (!TEST_KEY.test(key)) throw new Error("Stripe is disabled in preview: STRIPE_TEST_SECRET_KEY is not a test-mode key");
    return { key, mode: "test" };
  }
  const key = env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");
  return { key, mode: /^(sk|rk)_live_/.test(key) ? "live" : "test" };
}
