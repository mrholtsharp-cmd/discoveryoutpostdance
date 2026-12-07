import { describe, it, expect } from "vitest";
import { cashDiscountPerClassCents, cashDiscountTotalCents } from "./cash-discount";

describe("cash discount", () => {
  it("monthly plan: $5 per class", () => {
    expect(cashDiscountPerClassCents("monthly")).toBe(500);
    expect(cashDiscountTotalCents("monthly", 3, true)).toBe(1500);
  });
  it("semester plan: $10 per class ($110 online -> $100 cash, $130 -> $120)", () => {
    expect(11000 - cashDiscountTotalCents("semester", 1, true)).toBe(10000);
    expect(13000 - cashDiscountTotalCents("semester", 1, true)).toBe(12000);
    expect(cashDiscountTotalCents("semester", 2, true)).toBe(2000);
  });
  it("monthly pairs: $30 online -> $25 cash", () => {
    expect(3000 - cashDiscountTotalCents("monthly", 1, true)).toBe(2500);
  });
  it("no discount when not paying cash or no classes", () => {
    expect(cashDiscountTotalCents("semester", 2, false)).toBe(0);
    expect(cashDiscountTotalCents("monthly", 0, true)).toBe(0);
  });
});
