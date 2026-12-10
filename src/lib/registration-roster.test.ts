import { describe, it, expect } from "vitest";
import { classAmountDueCents, toRosterRow, rosterToCsv, csvCell, ROSTER_COLUMNS } from "./registration-roster";

const base = {
  registration_id: "r1", created_at: "2026-12-07T00:00:00Z", student_name: "Test Kid", age: 6,
  parent_name: "Test Parent", parent_email: "p@example.com", parent_phone: "555", class_name: "Dance 5–6",
  class_day_time: "Wednesday 1:00", term_label: "Jan–Apr 2027", tuition_plan: "monthly" as const, cash_payment: false,
  monthly_online_cents: 3500, semester_online_cents: 13000, placement_status: "approved", payment_status: "pending",
  invoice_number: null, invoice_status: null, invoice_total_cents: null,
};

describe("roster amounts", () => {
  it("monthly online is $35, monthly cash $30", () => {
    expect(classAmountDueCents(base)).toBe(3500);
    expect(classAmountDueCents({ ...base, cash_payment: true })).toBe(3000);
  });
  it("$30 online monthly class is $25 cash", () => {
    expect(classAmountDueCents({ ...base, monthly_online_cents: 3000 })).toBe(3000);
    expect(classAmountDueCents({ ...base, monthly_online_cents: 3000, cash_payment: true })).toBe(2500);
  });
  it("1-hour semester online $130, cash $120; 30-min $110 / $100", () => {
    expect(classAmountDueCents({ ...base, tuition_plan: "semester" })).toBe(13000);
    expect(classAmountDueCents({ ...base, tuition_plan: "semester", cash_payment: true })).toBe(12000);
    expect(classAmountDueCents({ ...base, tuition_plan: "semester", semester_online_cents: 11000, cash_payment: true })).toBe(10000);
  });
  it("waitlisted rows owe nothing yet", () => {
    expect(classAmountDueCents({ ...base, placement_status: "waitlisted" })).toBe(0);
  });
  it("row shows both cash and online prices", () => {
    const r = toRosterRow(base);
    expect([r.monthly_online, r.monthly_cash, r.semester_online, r.semester_cash]).toEqual(["$35.00", "$30.00", "$130.00", "$120.00"]);
  });
});

describe("roster CSV", () => {
  it("has no sensitive columns", () => {
    const keys = ROSTER_COLUMNS.map((c) => c.key).join(" ");
    expect(keys).not.toMatch(/card|cvc|stripe|token|medical|allerg|birth|address|emergency/i);
  });
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(rosterToCsv([toRosterRow({ ...base, student_name: "+cmd" })])).toContain("'+cmd");
  });
});
