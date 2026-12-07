import { describe, expect, it } from "vitest";
import { stripeModeLabel } from "./stripe-mode";

describe("stripeModeLabel", () => {
  it("uses Stripe's livemode flag first", () => {
    expect(stripeModeLabel(true, "sk_test_x")).toBe("live");
    expect(stripeModeLabel(false, "rk_live_x")).toBe("test");
  });
  it("treats live restricted and secret keys as live", () => {
    expect(stripeModeLabel(undefined, "rk_live_abc")).toBe("live");
    expect(stripeModeLabel(undefined, "sk_live_abc")).toBe("live");
  });
  it("treats test or missing keys as test", () => {
    expect(stripeModeLabel(undefined, "rk_test_abc")).toBe("test");
    expect(stripeModeLabel(undefined, "sk_test_abc")).toBe("test");
    expect(stripeModeLabel(undefined, undefined)).toBe("test");
  });
});
