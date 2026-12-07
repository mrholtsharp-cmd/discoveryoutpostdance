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
  return now.toISOString().slice(0, 10) < LEGACY_RENEWALS_END_ISO;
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

const ym = (d: Date) => d.getFullYear() * 12 + d.getMonth(); // month index

// Term a new registration belongs to: the term in progress, else the next one.
// null when no term is open (registration should say so instead of billing).
export function termForRegistration(now: Date = new Date()): Term | null {
  const today = now.toISOString().slice(0, 10);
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
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return TERMS.find((t) => t.year === y && t.months.includes(m) && m !== t.months[0]) ?? null;
}
