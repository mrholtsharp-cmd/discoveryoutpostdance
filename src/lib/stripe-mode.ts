export type StripeMode = "live" | "test";

/**
 * Decide the Stripe mode label. Stripe's own `livemode` flag on a session or
 * event wins; otherwise fall back to the key prefix (sk_live_/rk_live_ = live).
 * Server-only callers pass the key; nothing here logs or returns it.
 */
export function stripeModeLabel(livemode: unknown, key?: string | null): StripeMode {
  if (livemode === true) return "live";
  if (livemode === false) return "test";
  return /^(sk|rk)_live_/.test(key ?? "") ? "live" : "test";
}
