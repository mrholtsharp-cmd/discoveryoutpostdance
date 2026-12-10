import { describe, it, expect } from "vitest";
import { stagedScheduleRows, stagedTuitionRows } from "./next-season-draft";
import { cashDiscountTotalCents } from "./cash-discount";
import { isPreviewHostname } from "./preview-host";

describe("staged Jan–Apr 2027 schedule", () => {
  it("schedule has 9 Wednesday rows including Ross", () => {
    expect(stagedScheduleRows()).toHaveLength(9);
    expect(stagedScheduleRows().some((c) => c.name === "Ross")).toBe(true);
  });
  it("registration/tuition excludes Ross", () => {
    expect(stagedTuitionRows()).toHaveLength(8);
    expect(stagedTuitionRows().some((c) => c.name === "Ross")).toBe(false);
  });
  it("online prices: $30/mo for Musical Theater, Adult Tap, Adult Jazz, $35/mo others; semester 30 min $110, 1 hour $130", () => {
    const lower = ["Musical Theater Dance", "Adult Ladies Tap", "Adult Ladies Jazz"];
    for (const c of stagedTuitionRows()) {
      expect(c.monthly_online_cents).toBe(lower.includes(c.name) ? 3000 : 3500);
      expect(c.semester_online_cents).toBe(c.minutes === 30 ? 11000 : 13000);
    }
  });
  it("cash prices match owner list after discounts", () => {
    const c30 = stagedTuitionRows().find((c) => c.minutes === 30)!;
    const tap = stagedTuitionRows().find((c) => c.name === "Adult Ladies Tap")!;
    expect(tap.monthly_online_cents! - cashDiscountTotalCents("monthly", 1, true)).toBe(2500);
    const c60 = stagedTuitionRows().find((c) => c.minutes === 60)!;
    expect(c30.monthly_online_cents! - cashDiscountTotalCents("monthly", 1, true)).toBe(3000);
    expect(c60.monthly_online_cents! - cashDiscountTotalCents("monthly", 1, true)).toBe(3000);
    expect(c30.semester_online_cents! - cashDiscountTotalCents("semester", 1, true)).toBe(10000);
    expect(c60.semester_online_cents! - cashDiscountTotalCents("semester", 1, true)).toBe(12000);
  });
});

describe("preview host", () => {
  it("previews yes, published and custom domain no", () => {
    expect(isPreviewHostname("id-preview--ab34fa19-5c49-4bf2-a51f-32a874a727a3.lovable.app")).toBe(true);
    expect(isPreviewHostname("discoveryoutpostdance.lovable.app")).toBe(false);
    expect(isPreviewHostname("discoveryoutpost.dance")).toBe(false);
    expect(isPreviewHostname("www.discoveryoutpost.dance")).toBe(false);
    expect(isPreviewHostname("discovery-outpost.lovableproject.com")).toBe(false);
    expect(isPreviewHostname("ab34fa19-5c49-4bf2-a51f-32a874a727a3.lovableproject.com")).toBe(false);
    expect(isPreviewHostname("project--ab34fa19-5c49-4bf2-a51f-32a874a727a3.lovable.app")).toBe(false);
    expect(isPreviewHostname("evil-id-preview--x.example.com")).toBe(false);
  });
  it("localhost counts only in development", () => {
    expect(isPreviewHostname("localhost", true)).toBe(true);
    expect(isPreviewHostname("localhost", false)).toBe(false);
  });
});
