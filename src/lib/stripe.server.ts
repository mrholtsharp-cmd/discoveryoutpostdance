// Server-only Stripe client (BYOK). Production uses STRIPE_SECRET_KEY; preview
// (dev server or a Lovable preview host) requires STRIPE_TEST_SECRET_KEY and fails closed.
// Never import this from client-reachable module scope; import lazily inside handlers.
import Stripe from "stripe";
import { createServerOnlyFn } from "@tanstack/react-start";
import { isPreviewHostname } from "./preview-host";
import { selectStripeSecret } from "./stripe-key";

// The request helper is loaded server-only so client bundles never import it.
const isPreviewRuntime = createServerOnlyFn(async (): Promise<boolean> => {
  if (import.meta.env.DEV) return true;
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    return isPreviewHostname(new URL(getRequest().url).hostname, false);
  } catch {
    return false;
  }
});

export async function getStripeSecret(): Promise<{ key: string; mode: "live" | "test" }> {
  return selectStripeSecret(await isPreviewRuntime(), {
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_TEST_SECRET_KEY: process.env.STRIPE_TEST_SECRET_KEY,
  });
}

const _clients = new Map<string, Stripe>();
export async function getStripe(): Promise<Stripe> {
  const { key } = await getStripeSecret();
  let c = _clients.get(key);
  if (!c) {
    c = new Stripe(key, { apiVersion: "2024-06-20" as never });
    _clients.set(key, c);
  }
  return c;
}

export function getStripeErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { message?: string; raw?: { message?: string } };
    return e.raw?.message ?? e.message ?? "Stripe request failed";
  }
  return "Stripe request failed";
}

// 4 months, in seconds (used for Checkout Session expires_at)
export const PAYMENT_LINK_TTL_SECONDS = 60 * 60 * 24 * 30 * 4;
// Stripe caps `expires_at` at 24h from creation for Checkout Sessions.
// So the actual live Checkout Session expires in 24h; we also track a
// business-level 4-month expiration in our DB and refuse to re-use / display
// links beyond that window (regenerating a new Session on demand).
export const STRIPE_SESSION_MAX_SECONDS = 60 * 60 * 23; // 23h to stay under Stripe's 24h cap