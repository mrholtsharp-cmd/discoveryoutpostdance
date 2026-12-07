// Billing terms. Isomorphic, no I/O.
//
// RELEASE SWITCH: while TERM_CUTOVER_RELEASED is false every caller gets the
// legacy Aug–Nov behaviour from season.ts, unchanged. Flip it to true only in
// the same release as the Jan–Apr 2027 cutover SQL
// (.lovable/staged/jan-2027-cutover.sql), after the owner confirms prices.
import { getSeasonInfo } from "./season";

export const TERM_CUTOVER_RELEASED = false;

// Old (Fall 2026) classes end Jan 6, 2027. No legacy renewal runs on or after
// the 1st of that month, so old enrollments are never billed for Jan 2027+.
export const LEGACY_RENEWALS_END_ISO = "2027-01-01";
export function legacyRenewalsAllowed(now: Date = new Date()): boolean {
  return studioDateISO(now) < LEGACY_RENEWALS_END_ISO;
}

export type Term = {
  key: string; // matches class_schedule.term_key after cutover
  year: number; // stored in invoices.semester_year
  label: string; // stored in invoices.semester_label
  startISO: string; // first class day
  endISO: string; // last class day
  months: number[]; // 1-indexed calendar months billed
};

export const TERMS: Term[] = [
  { key: "spring-2027", year: 2027, label: "Jan–Apr 2027", startISO: "2027-01-06", endISO: "2027-04-28", months: [1, 2, 3, 4] },
];

export type BillingTerm = {
  key: string | null; // null = legacy season
  year: number;
  label: string;
  months: number[]; // months still to be billed from `now`, including the current one
  firstMonth: number;
};

// All term/billing dates use the studio's local calendar (Lawton, OK), not UTC,
// so a late-evening Jan 31 registration is still January.
export const STUDIO_TIME_ZONE = "America/Chicago";
export function studioDateISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function studioYearMonth(now: Date = new Date()): { year: number; month: number } {
  const iso = studioDateISO(now);
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}
export const monthKeyOf = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;
export function studioMonthKey(now: Date = new Date()): string {
  const { year, month } = studioYearMonth(now);
  return monthKeyOf(year, month);
}
const ym = (d: Date) => { const { year, month } = studioYearMonth(d); return year * 12 + (month - 1); };

// Term a new registration belongs to: the term in progress, else the next one.
// null when no term is open (registration should say so instead of billing).
export function termForRegistration(now: Date = new Date()): Term | null {
  const today = studioDateISO(now);
  return TERMS.find((t) => today <= t.endISO) ?? null;
}

// Months of `term` still billable from `now` (whole term when it hasn't started).
export function remainingTermMonths(term: Term, now: Date = new Date()): number[] {
  const cur = ym(now);
  return term.months.filter((m) => term.year * 12 + (m - 1) >= cur);
}

export function billingTermFor(now: Date = new Date(), released: boolean = TERM_CUTOVER_RELEASED): BillingTerm | null {
  if (!released) {
    const s = getSeasonInfo(now);
    return { key: null, year: s.seasonYear, label: `Fall ${s.seasonYear}`, months: s.chargeMonths, firstMonth: s.chargeMonths[0] ?? 8 };
  }
  const t = termForRegistration(now);
  if (!t) return null;
  return { key: t.key, year: t.year, label: t.label, months: remainingTermMonths(t, now), firstMonth: t.months[0] };
}

// Monthly renewal (cron on the 1st): the term whose month `now` is, but never
// its first month — the registration invoice already covers that month.
// null = do not create any renewal invoices this run.
export function renewalTermFor(now: Date = new Date(), released: boolean = TERM_CUTOVER_RELEASED): Term | null {
  if (!released) return null; // legacy path handled by caller
  const { year: y, month: m } = studioYearMonth(now);
  return TERMS.find((t) => t.year === y && t.months.includes(m) && m !== t.months[0]) ?? null;
}

export function termByKey(key: string | null | undefined): Term | null {
  return TERMS.find((t) => t.key === key) ?? null;
}

// Month a "pay monthly" registration invoice covers: the first month still
// billable in the term. Stored on the invoice as renewal_month so the renewal
// run for that month skips those classes (no double charge on the 1st).
export function registrationCoverageMonthKey(bt: BillingTerm): string | null {
  const m = bt.months[0];
  return m == null ? null : monthKeyOf(bt.year, m);
}

// True once the term's first class day has passed (mid-term join).
export function termHasStarted(term: Term, now: Date = new Date()): boolean {
  return studioDateISO(now) >= term.startISO;
}

export type CoverageInvoice = {
  status: string;
  renewal_month: string | null;
  invoice_preference: string | null;
  lines: Array<{ category: string; student_id: string | null; class_id: string | null }>;
};
// (student, class) pairs whose tuition for `monthKey` is already billed: a
// non-cancelled invoice for that month, or a whole-term (semester / one
// semester invoice) tuition line in the same term.
export function coveredPairs(invoices: CoverageInvoice[], monthKey: string): Set<string> {
  const out = new Set<string>();
  for (const inv of invoices) {
    if (inv.status === "cancelled") continue;
    const sameMonth = inv.renewal_month === monthKey;
    for (const l of inv.lines) {
      if (!l.category.startsWith("tuition_") || !l.student_id || !l.class_id) continue;
      const wholeTerm = l.category === "tuition_semester" || inv.invoice_preference !== "monthly";
      if (!wholeTerm && !sameMonth) continue;
      out.add(`${l.student_id}:${l.class_id}`);
    }
  }
  return out;
}


// Term assignment for a class created in the admin after cutover: the term
// registration is open for (else the latest term). {} before cutover, because
// the column doesn't exist yet.
export function newClassTermFields(now: Date = new Date(), released: boolean = TERM_CUTOVER_RELEASED): { term_key?: string } {
  if (!released) return {};
  const t = termForRegistration(now) ?? TERMS[TERMS.length - 1];
  return t ? { term_key: t.key } : {};
}

// Months of tuition a monthly-plan registration covers in total. Registration
// summary and invoice creation both use it so shown totals match invoices.
export function billedMonthCount(now: Date = new Date(), released: boolean = TERM_CUTOVER_RELEASED, legacyMonths = 4): number {
  if (!released) return legacyMonths;
  const bt = billingTermFor(now, true);
  return bt ? Math.max(1, bt.months.length) : legacyMonths;
}

// Semester payment promise: one flat price for the whole term, whenever the
// family joins (not prorated). After the term starts the registration screen
// says so and shows the monthly total for the months left, which may be lower.
export function midTermJoin(now: Date = new Date(), released: boolean = TERM_CUTOVER_RELEASED): { monthsLeft: number } | null {
  if (!released) return null;
  const t = termForRegistration(now);
  if (!t || !termHasStarted(t, now)) return null;
  return { monthsLeft: remainingTermMonths(t, now).length };
}
