import { describe, it, expect } from "vitest";
import { TERMS, termForRegistration, remainingTermMonths } from "./terms";

const spring = TERMS[0];
const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe("Jan–Apr 2027 term", () => {
  it("is Jan 6–Apr 28, 2027, billed Jan–Apr", () => {
    expect(spring.startISO).toBe("2027-01-06");
    expect(spring.endISO).toBe("2027-04-28");
    expect(spring.months).toEqual([1, 2, 3, 4]);
  });
  it("advance registration in Dec 2026 joins the Jan–Apr term with all 4 months", () => {
    expect(termForRegistration(d("2026-12-07"))?.key).toBe("spring-2027");
    expect(remainingTermMonths(spring, d("2026-12-07"))).toEqual([1, 2, 3, 4]);
  });
  it("mid-term registration bills only remaining months", () => {
    expect(remainingTermMonths(spring, d("2027-03-10"))).toEqual([3, 4]);
  });
  it("no term open after Apr 28, 2027", () => {
    expect(termForRegistration(d("2027-04-29"))).toBeNull();
  });
});

import { billingTermFor, renewalTermFor } from "./terms";
describe("release switch", () => {
  it("before release: legacy Fall behaviour, no term renewals", () => {
    expect(billingTermFor(d("2026-12-07"), false)?.label).toBe("Fall 2027");
    expect(renewalTermFor(d("2027-02-01"), false)).toBeNull();
  });
  it("after release: Dec 2026 registration is Jan–Apr 2027", () => {
    const b = billingTermFor(d("2026-12-07"), true)!;
    expect(b.label).toBe("Jan–Apr 2027");
    expect(b.year).toBe(2027);
    expect(b.months).toEqual([1, 2, 3, 4]);
  });
});
describe("monthly renewals after release", () => {
  it("Jan 1 creates none (registration invoice covers January)", () => {
    expect(renewalTermFor(d("2027-01-01"), true)).toBeNull();
  });
  it("Feb, Mar, Apr renew for the new term", () => {
    for (const m of ["02", "03", "04"]) expect(renewalTermFor(d(`2027-${m}-01`), true)?.key).toBe("spring-2027");
  });
  it("no renewals in Dec 2026 or May 2027", () => {
    expect(renewalTermFor(d("2026-12-01"), true)).toBeNull();
    expect(renewalTermFor(d("2027-05-01"), true)).toBeNull();
  });
});

import { legacyRenewalsAllowed } from "./terms";
describe("old classes end Jan 6, 2027", () => {
  it("legacy renewals still run Dec 1, 2026", () => {
    expect(legacyRenewalsAllowed(d("2026-12-01"))).toBe(true);
  });
  it("no legacy renewals Jan 1, 2027 or later", () => {
    for (const s of ["2027-01-01", "2027-01-06", "2027-02-01", "2027-08-01"]) expect(legacyRenewalsAllowed(d(s))).toBe(false);
  });
  it("after release old classes never renew: Jan–Apr renewals only for the new term key", () => {
    expect(renewalTermFor(d("2027-02-01"), true)?.key).toBe("spring-2027");
  });
});

import { studioMonthKey, registrationCoverageMonthKey, coveredPairs, newClassTermFields, billedMonthCount, midTermJoin } from "./terms";
describe("studio calendar (Lawton time, not UTC)", () => {
  it("9 pm Jan 31 Lawton time is still January", () => {
    const lateJan31 = new Date("2027-02-01T03:00:00Z");
    expect(studioMonthKey(lateJan31)).toBe("2027-01");
    expect(billingTermFor(lateJan31, true)?.months).toEqual([1, 2, 3, 4]);
  });
});
describe("no double billing at a month boundary", () => {
  it("a pay-monthly registration made Feb 1 covers February", () => {
    const b = billingTermFor(d("2027-02-01"), true)!;
    expect(registrationCoverageMonthKey(b)).toBe("2027-02");
  });
  it("February renewal skips classes already on a February invoice or paid for the term", () => {
    const covered = coveredPairs([
      { status: "new", renewal_month: "2027-02", invoice_preference: "monthly", lines: [{ category: "tuition_monthly", student_id: "s1", class_id: "c1" }] },
      { status: "paid", renewal_month: null, invoice_preference: "semester", lines: [{ category: "tuition_semester", student_id: "s2", class_id: "c2" }] },
      { status: "cancelled", renewal_month: "2027-02", invoice_preference: "monthly", lines: [{ category: "tuition_monthly", student_id: "s3", class_id: "c3" }] },
      { status: "paid", renewal_month: "2027-01", invoice_preference: "monthly", lines: [{ category: "tuition_monthly", student_id: "s4", class_id: "c4" }] },
    ], "2027-02");
    expect([...covered].sort()).toEqual(["s1:c1", "s2:c2"]);
  });
});
describe("classes added in the admin after cutover", () => {
  it("get the open term, so renewals include them and the SQL never retires them", () => {
    expect(newClassTermFields(d("2026-12-20"), true)).toEqual({ term_key: "spring-2027" });
  });
  it("get nothing before cutover (column doesn't exist yet)", () => {
    expect(newClassTermFields(d("2026-12-20"), false)).toEqual({});
  });
});
describe("monthly totals and mid-term semester promise", () => {
  it("monthly plan covers 4 months before the term, 2 when joining in March", () => {
    expect(billedMonthCount(d("2026-12-20"), true)).toBe(4);
    expect(billedMonthCount(d("2027-03-10"), true)).toBe(2);
    expect(billedMonthCount(d("2027-03-10"), false)).toBe(4);
  });
  it("mid-term notice only after Jan 6, 2027 and only after release", () => {
    expect(midTermJoin(d("2027-01-05"), true)).toBeNull();
    expect(midTermJoin(d("2027-03-10"), true)).toEqual({ monthsLeft: 2 });
    expect(midTermJoin(d("2027-03-10"), false)).toBeNull();
  });
});
