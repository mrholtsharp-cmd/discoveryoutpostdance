// Client-safe roster rules shared by the studio notification email and the
// admin roster export, so both show the same columns and amounts.
// Deliberately excludes card data, Stripe ids/tokens, DOB, medical notes,
// allergies, addresses and emergency contacts.
import { cashDiscountPerClassCents, type TuitionPlan } from "@/lib/cash-discount";
import { SEMESTER_MONTHS } from "@/lib/business";

export const STUDIO_NOTIFY_EMAIL = "discoveryoutpostdance@gmail.com";

export type RosterInput = {
  registration_id: string;
  created_at: string;
  student_name: string;
  age: number | null;
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  class_name: string;
  class_day_time: string;
  term_label: string;
  tuition_plan: TuitionPlan;
  cash_payment: boolean;
  monthly_online_cents: number | null;
  semester_online_cents: number | null;
  placement_status: string; // approved / waitlisted / pending / declined
  payment_status: string;
  invoice_number: string | null;
  invoice_status: string | null;
  invoice_total_cents: number | null;
};

export type RosterRow = Record<(typeof ROSTER_COLUMNS)[number]["key"], string>;

export const ROSTER_COLUMNS = [
  { key: "registration_id", label: "Registration ID" },
  { key: "created_at", label: "Created" },
  { key: "student_name", label: "Student" },
  { key: "age", label: "Age" },
  { key: "parent_name", label: "Parent" },
  { key: "parent_email", label: "Parent email" },
  { key: "parent_phone", label: "Parent phone" },
  { key: "class_name", label: "Class" },
  { key: "class_day_time", label: "Day / time" },
  { key: "term", label: "Term" },
  { key: "tuition_plan", label: "Plan" },
  { key: "payment_option", label: "Payment option" },
  { key: "monthly_online", label: "Monthly online" },
  { key: "monthly_cash", label: "Monthly cash" },
  { key: "semester_online", label: "Semester online" },
  { key: "semester_cash", label: "Semester cash" },
  { key: "class_amount_due", label: "Class amount due" },
  { key: "status", label: "Status" },
  { key: "payment_status", label: "Payment status" },
  { key: "invoice_number", label: "Invoice #" },
  { key: "invoice_status", label: "Invoice status" },
  { key: "invoice_total", label: "Invoice total (incl. fees)" },
] as const;

const money = (cents: number | null | undefined) =>
  cents == null ? "" : `$${(cents / 100).toFixed(2)}`;

/** Semester price on file, falling back to monthly × SEMESTER_MONTHS like registration does. */
export function semesterOnlineCents(monthly: number | null, semester: number | null): number | null {
  if (semester != null) return semester;
  return monthly == null ? null : monthly * SEMESTER_MONTHS;
}

/** Tuition owed for this one class under the chosen plan/payment. Waitlisted rows owe nothing yet. */
export function classAmountDueCents(r: Pick<RosterInput, "tuition_plan" | "cash_payment" | "monthly_online_cents" | "semester_online_cents" | "placement_status">): number | null {
  if (r.placement_status === "waitlisted" || r.placement_status === "declined") return 0;
  const online = r.tuition_plan === "semester"
    ? semesterOnlineCents(r.monthly_online_cents, r.semester_online_cents)
    : r.monthly_online_cents;
  if (online == null) return null;
  const discount = r.cash_payment ? cashDiscountPerClassCents(r.tuition_plan) : 0;
  return Math.max(0, online - discount);
}

export function toRosterRow(r: RosterInput): RosterRow {
  const sem = semesterOnlineCents(r.monthly_online_cents, r.semester_online_cents);
  const cashOf = (c: number | null, plan: TuitionPlan) => (c == null ? null : Math.max(0, c - cashDiscountPerClassCents(plan)));
  return {
    registration_id: r.registration_id,
    created_at: r.created_at,
    student_name: r.student_name,
    age: r.age == null ? "" : String(r.age),
    parent_name: r.parent_name,
    parent_email: r.parent_email,
    parent_phone: r.parent_phone,
    class_name: r.class_name,
    class_day_time: r.class_day_time,
    term: r.term_label,
    tuition_plan: r.tuition_plan === "semester" ? "Semester" : "Monthly",
    payment_option: r.cash_payment ? "Cash" : "Online invoice",
    monthly_online: money(r.monthly_online_cents),
    monthly_cash: money(cashOf(r.monthly_online_cents, "monthly")),
    semester_online: money(sem),
    semester_cash: money(cashOf(sem, "semester")),
    class_amount_due: money(classAmountDueCents(r)),
    status: r.placement_status,
    payment_status: r.payment_status,
    invoice_number: r.invoice_number ?? "",
    invoice_status: r.invoice_status ?? "",
    invoice_total: money(r.invoice_total_cents),
  };
}

/** Spreadsheet-safe cell: quotes, and neutralises formula prefixes. */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function rosterToCsv(rows: RosterRow[]): string {
  const header = ROSTER_COLUMNS.map((c) => csvCell(c.label)).join(",");
  const body = rows.map((r) => ROSTER_COLUMNS.map((c) => csvCell(r[c.key])).join(","));
  return [header, ...body].join("\r\n") + "\r\n";
}
