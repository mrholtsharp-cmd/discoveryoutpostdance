import { describe, expect, it } from "vitest";
import { selectStripeSecret } from "./stripe-key";

const LIVE = "rk_live_fake";
const TEST = "sk_test_fake";

describe("selectStripeSecret", () => {
  it("preview requires the test key", () => {
    expect(() => selectStripeSecret(true, { STRIPE_SECRET_KEY: LIVE })).toThrow(/not configured/);
  });
  it("preview never falls back to the live key", () => {
    expect(() => selectStripeSecret(true, { STRIPE_SECRET_KEY: LIVE, STRIPE_TEST_SECRET_KEY: "" })).toThrow();
  });
  it("preview rejects a live key stored as the test key", () => {
    expect(() => selectStripeSecret(true, { STRIPE_TEST_SECRET_KEY: LIVE })).toThrow(/not a test-mode key/);
    expect(() => selectStripeSecret(true, { STRIPE_TEST_SECRET_KEY: "sk_live_x" })).toThrow(/not a test-mode key/);
  });
  it("preview uses a valid test key", () => {
    expect(selectStripeSecret(true, { STRIPE_SECRET_KEY: LIVE, STRIPE_TEST_SECRET_KEY: TEST })).toEqual({ key: TEST, mode: "test" });
  });
  it("production ignores the test key and uses the live key", () => {
    expect(selectStripeSecret(false, { STRIPE_SECRET_KEY: LIVE, STRIPE_TEST_SECRET_KEY: TEST })).toEqual({ key: LIVE, mode: "live" });
  });
  it("production without the live key fails even if a test key exists", () => {
    expect(() => selectStripeSecret(false, { STRIPE_TEST_SECRET_KEY: TEST })).toThrow(/STRIPE_SECRET_KEY/);
  });
});
