// Client-safe helpers for showing class prices. Mirrors the fallback used at
// registration: semester price = saved semester price, else monthly × SEMESTER_MONTHS.
import { SEMESTER_MONTHS } from "@/lib/business";

export type PricedClass = {
  monthly_tuition_cents: number | null;
  semester_tuition_cents?: number | null;
};

export function semesterCentsFor(c: PricedClass): number | null {
  if (c.semester_tuition_cents != null) return c.semester_tuition_cents;
  if (c.monthly_tuition_cents == null) return null;
  return c.monthly_tuition_cents * SEMESTER_MONTHS;
}

export function dollarsToCents(v: string): number | null {
  const t = v.trim().replace(/^\$/, "");
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}

export function centsToDollarInput(c: number | null | undefined): string {
  return c == null ? "" : (c / 100).toFixed(2).replace(/\.00$/, "");
}
