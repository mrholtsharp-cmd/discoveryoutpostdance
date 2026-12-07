import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { stagedScheduleRows } from "./next-season-draft";

const sql = readFileSync(".lovable/staged/jan-2027-cutover.sql", "utf8");
const rows = [...sql.matchAll(/\('Wednesday','([^']+)','([^']+)',(\d+),(NULL|'[^']*'),(NULL|\d+),(NULL|\d+),(true|false),(true|false),'spring-2027'\)/g)];

describe("cutover SQL matches the confirmed list", () => {
  it("has exactly 9 Wednesday rows, no placeholders, no deletes", () => {
    expect(rows).toHaveLength(9);
    expect(sql).not.toMatch(/__MONTHLY_/);
    expect(sql).not.toMatch(/\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i);
    expect(sql).not.toMatch(/UPDATE public\.(enrollments|invoices|invoice_line_items)/i);
  });
  it("each row's name, age group, time and prices equal the staged list", () => {
    const staged = stagedScheduleRows();
    rows.forEach((r, i) => {
      const s = staged[i];
      expect(r[1]).toBe(s.name);
      expect(r[2]).toBe(s.time);
      expect(r[4]).toBe(s.age_group == null ? "NULL" : `'${s.age_group}'`);
      expect(r[5]).toBe(s.monthly_online_cents == null ? "NULL" : String(s.monthly_online_cents));
      expect(r[6]).toBe(s.semester_online_cents == null ? "NULL" : String(s.semester_online_cents));
      expect(r[8]).toBe(String(s.registrable));
    });
  });
  it("Ross is schedule-only with no price", () => {
    const ross = rows.find((r) => r[1] === "Ross")!;
    expect([ross[5], ross[6], ross[8]]).toEqual(["NULL", "NULL", "false"]);
  });
});

describe("cutover SQL re-run safety", () => {
  it("retires old classes only on the first apply", () => {
    expect(sql).toMatch(/WHERE term_key IS NULL\s+AND NOT EXISTS \(SELECT 1 FROM public\.class_schedule WHERE term_key = 'spring-2027'\)/);
  });
  it("new class times include AM/PM", () => {
    for (const r of rows) expect(r[2]).toMatch(/^\d{1,2}:\d{2} [AP]M – \d{1,2}:\d{2} [AP]M$/);
  });
});
