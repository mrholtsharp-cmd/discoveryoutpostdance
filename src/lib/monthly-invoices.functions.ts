// Monthly tuition renewal — generates month 2..N invoices for parents on the
// monthly plan. Triggered by pg_cron on the 1st of each month. Also exposed
// as an admin-callable server fn for manual runs.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getSeasonInfo } from "./season";
import { renewalTermFor, TERM_CUTOVER_RELEASED, legacyRenewalsAllowed, studioMonthKey, coveredPairs, type CoverageInvoice } from "./terms";
import {
  SEMESTER_MONTHS,
  CASH_DISCOUNT_PER_CLASS_CENTS,
  seasonLabel,
  defaultDueDateISO,
} from "./business";

function currentMonthKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(d = new Date()): string {
  return d.toLocaleString("en-US", { month: "long", year: "numeric" });
}

type RenewalResult = {
  ok: true;
  month: string;
  parents_considered: number;
  invoices_created: number;
  deduped: number;
  errors: Array<{ parent_id: string; message: string }>;
};

/**
 * For each parent who has any active enrollment AND whose most recent invoice
 * was configured monthly (tuition_plan='monthly' AND invoice_preference='monthly'),
 * generate a one-month tuition invoice for the current calendar month.
 * Idempotent per (parent, month) via idempotency_key = `monthly-{parent}-{YYYY-MM}`.
 */
export async function generateMonthlyRenewalInvoices(now: Date = new Date()): Promise<RenewalResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // After cutover, months follow the studio's local calendar (same as registration).
  const monthKey = TERM_CUTOVER_RELEASED ? studioMonthKey(now) : currentMonthKey(now);
  const label = TERM_CUTOVER_RELEASED
    ? new Date(`${monthKey}-15T12:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    : monthLabel(now);
  // After cutover: only Feb–Apr of the Jan–Apr term renew, and only classes of
  // that term (old classes' enrollments never renew). Legacy path unchanged.
  const term = TERM_CUTOVER_RELEASED ? renewalTermFor(now) : null;
  if ((TERM_CUTOVER_RELEASED && !term) || (!TERM_CUTOVER_RELEASED && !legacyRenewalsAllowed(now))) {
    return { ok: true, month: monthKey, parents_considered: 0, invoices_created: 0, deduped: 0, errors: [] };
  }
  const seasonYear = term ? term.year : getSeasonInfo().seasonYear;
  const termLabel = term ? term.label : seasonLabel(seasonYear);

  // Find parents on monthly plan (based on their most recent invoice this season)
  const { data: recentInvoices, error: invErr } = await supabaseAdmin
    .from("invoices")
    .select("id, parent_id, tuition_plan, invoice_preference, cash_payment, parent_email, parent_name, created_at")
    .eq("semester_year", seasonYear)
    .order("created_at", { ascending: false });
  if (invErr) throw new Error(invErr.message);

  const monthlyParents = new Map<string, { email: string; name: string; cash: boolean }>();
  for (const row of (recentInvoices ?? []) as any[]) {
    if (monthlyParents.has(row.parent_id)) continue;
    if (row.tuition_plan === "monthly" && row.invoice_preference === "monthly") {
      monthlyParents.set(row.parent_id, {
        email: row.parent_email, name: row.parent_name, cash: !!row.cash_payment,
      });
    }
  }

  const result: RenewalResult = {
    ok: true, month: monthKey, parents_considered: monthlyParents.size,
    invoices_created: 0, deduped: 0, errors: [],
  };

  for (const [parentId, meta] of monthlyParents) {
    try {
      // Dedupe
      const idem = `monthly-${parentId}-${monthKey}`;
      const { data: existing } = await supabaseAdmin
        .from("invoices").select("id").eq("idempotency_key", idem).maybeSingle();
      if (existing) { result.deduped++; continue; }

      // Load active enrollments for this parent's students
      const { data: students } = await supabaseAdmin
        .from("students").select("id, first_name, last_name").eq("parent_id", parentId);
      const studentIds = (students ?? []).map((s: any) => s.id);
      if (studentIds.length === 0) continue;

      const { data: enrolls } = await supabaseAdmin
        .from("enrollments")
        .select(term
          ? "id, student_id, class_id, status, class_schedule:class_id(id, class_name, monthly_tuition_cents, term_key)"
          : "id, student_id, class_id, status, class_schedule:class_id(id, class_name, monthly_tuition_cents)")
        .in("student_id", studentIds)
        .eq("status", "active");
      let active = (enrolls ?? []).filter((e: any) =>
        e.class_schedule?.monthly_tuition_cents && (!term || e.class_schedule?.term_key === term.key));
      if (term && active.length > 0) {
        // Skip classes already billed for this month (e.g. a registration
        // invoice that covers it) or paid for the whole term.
        const { data: prior, error: priorErr } = await supabaseAdmin
          .from("invoices")
          .select("status, renewal_month, invoice_preference, invoice_line_items(category, student_id, class_id)")
          .eq("parent_id", parentId)
          .eq("semester_label", termLabel);
        if (priorErr) throw new Error(priorErr.message);
        const covered = coveredPairs(((prior ?? []) as any[]).map((i): CoverageInvoice => ({
          status: i.status, renewal_month: i.renewal_month, invoice_preference: i.invoice_preference,
          lines: i.invoice_line_items ?? [],
        })), monthKey);
        active = active.filter((e: any) => !covered.has(`${e.student_id}:${e.class_id}`));
      }
      if (active.length === 0) continue;

      // Build line items: 1 month of tuition per active class
      const lines: any[] = [];
      let sort = 0;
      for (const e of active as any[]) {
        const stu = (students as any[]).find((s) => s.id === e.student_id);
        const stuName = stu ? `${stu.first_name} ${stu.last_name}`.trim() : "Student";
        lines.push({
          student_id: e.student_id,
          student_name: stuName,
          class_id: e.class_id,
          category: "tuition_monthly",
          description: `${e.class_schedule.class_name} — Monthly Tuition (${label})`,
          months: 1,
          unit_amount_cents: e.class_schedule.monthly_tuition_cents,
          amount_cents: e.class_schedule.monthly_tuition_cents,
          sort_order: sort++,
        });
      }
      const subtotal = lines.reduce((s, l) => s + l.amount_cents, 0);
      let discount = 0;
      if (meta.cash) {
        discount = CASH_DISCOUNT_PER_CLASS_CENTS * active.length;
        lines.push({
          student_id: null, student_name: null, class_id: null,
          category: "discount",
          description: `Cash Discount — $${(CASH_DISCOUNT_PER_CLASS_CENTS / 100).toFixed(2)} × ${active.length} class${active.length === 1 ? "" : "es"}`,
          months: null,
          unit_amount_cents: -CASH_DISCOUNT_PER_CLASS_CENTS,
          amount_cents: -discount,
          sort_order: sort++,
        });
      }
      const total = subtotal - discount;
      if (total <= 0) continue;

      // Allocate invoice number
      const { data: numRes, error: numErr } = await supabaseAdmin.rpc("next_invoice_number");
      if (numErr) throw new Error(numErr.message);
      const invoiceNumber = numRes as unknown as string;

      const { data: inv, error: insErr } = await supabaseAdmin
        .from("invoices")
        .insert({
          invoice_number: invoiceNumber,
          parent_id: parentId,
          parent_email: meta.email,
          parent_name: meta.name,
          semester_year: seasonYear,
          semester_label: termLabel,
          tuition_plan: "monthly",
          invoice_preference: "monthly",
          cash_payment: meta.cash,
          subtotal_cents: subtotal,
          discount_cents: discount,
          total_cents: total,
          status: "new",
          due_date: defaultDueDateISO(),
          notes: `Auto-generated tuition invoice for ${label}.`,
          idempotency_key: idem,
          renewal_month: monthKey,
        } as never)
        .select("id, invoice_number")
        .single();
      if (insErr || !inv) throw new Error(insErr?.message ?? "Insert failed");

      const lineRows = lines.map((l) => ({ ...l, invoice_id: inv.id }));
      const { error: linesErr } = await supabaseAdmin.from("invoice_line_items").insert(lineRows as never);
      if (linesErr) throw new Error(linesErr.message);

      // Monthly renewal creates the invoice as a draft (status "new"). An
      // admin must click "Send Invoice" from the admin dashboard to
      // generate the Stripe link and email the parent.

      result.invoices_created++;
    } catch (e: any) {
      result.errors.push({ parent_id: parentId, message: e?.message ?? String(e) });
    }
  }

  return result;
}

// Admin-callable manual trigger (for testing / catch-up).
export const runMonthlyRenewalManually = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!ok) throw new Error("Forbidden");
    return await generateMonthlyRenewalInvoices();
  });

export const MONTHLY_RENEWAL_MAX_MONTHS = SEMESTER_MONTHS;