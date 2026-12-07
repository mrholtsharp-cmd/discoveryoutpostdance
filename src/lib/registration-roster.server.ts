// Server-only: build roster rows from stored registrations and send the
// studio notification. Never import from client code.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { termByKey } from "@/lib/terms";
import { STUDIO_NOTIFY_EMAIL, toRosterRow, type RosterInput, type RosterRow } from "@/lib/registration-roster";

type RegRow = {
  id: string; created_at: string; student_name: string; age: number | null;
  parent_name: string; email: string; phone: string; desired_class: string;
  selected_class_id: string | null; tuition_plan: string | null; cash_payment: boolean | null;
  approval_status: string | null; payment_status: string | null;
};

const REG_COLS = "id, created_at, student_name, age, parent_name, email, phone, desired_class, selected_class_id, tuition_plan, cash_payment, approval_status, payment_status";

async function hydrate(regs: RegRow[]): Promise<RosterRow[]> {
  if (!regs.length) return [];
  const classIds = [...new Set(regs.map((r) => r.selected_class_id).filter(Boolean))] as string[];
  const { data: classes } = await supabaseAdmin
    .from("class_schedule")
    .select("id, class_name, day, time, monthly_tuition_cents, semester_tuition_cents, term_key")
    .in("id", classIds.length ? classIds : ["00000000-0000-0000-0000-000000000000"]);
  const clsById = new Map((classes ?? []).map((c: any) => [c.id, c]));

  // Link each registration to the newest tuition line on the family's invoice
  // for the same student + class.
  const emails = [...new Set(regs.map((r) => r.email.toLowerCase()))];
  const { data: invoices } = await supabaseAdmin
    .from("invoices")
    .select("id, invoice_number, parent_email, status, total_cents, created_at")
    .in("parent_email", emails)
    .order("created_at", { ascending: false });
  const invIds = (invoices ?? []).map((i: any) => i.id);
  const { data: lines } = invIds.length
    ? await supabaseAdmin.from("invoice_line_items").select("invoice_id, student_name, class_id").in("invoice_id", invIds)
    : { data: [] as any[] };
  const invById = new Map((invoices ?? []).map((i: any) => [i.id, i]));

  return regs.map((r) => {
    const c: any = r.selected_class_id ? clsById.get(r.selected_class_id) : null;
    const line = (lines ?? [])
      .filter((l: any) => l.class_id === r.selected_class_id && l.student_name === r.student_name && invById.get(l.invoice_id)?.parent_email === r.email.toLowerCase())
      .map((l: any) => invById.get(l.invoice_id))
      .filter((i: any) => i && i.created_at >= new Date(new Date(r.created_at).getTime() - 60_000).toISOString())
      .sort((a: any, b: any) => (a.created_at < b.created_at ? -1 : 1))[0] as any;
    const input: RosterInput = {
      registration_id: r.id,
      created_at: r.created_at,
      student_name: r.student_name,
      age: r.age,
      parent_name: r.parent_name,
      parent_email: r.email,
      parent_phone: r.phone,
      class_name: c?.class_name ?? r.desired_class,
      class_day_time: c ? `${c.day} ${c.time}` : "",
      term_label: termByKey(c?.term_key)?.label ?? (c?.term_key ?? ""),
      tuition_plan: r.tuition_plan === "semester" ? "semester" : "monthly",
      cash_payment: !!r.cash_payment,
      monthly_online_cents: c?.monthly_tuition_cents ?? null,
      semester_online_cents: c?.semester_tuition_cents ?? null,
      placement_status: r.approval_status ?? "pending",
      payment_status: r.payment_status ?? "",
      invoice_number: line?.invoice_number ?? null,
      invoice_status: line?.status ?? null,
      invoice_total_cents: line?.total_cents ?? null,
    };
    return toRosterRow(input);
  });
}

export async function rosterRowsForRegistrations(ids: string[]): Promise<RosterRow[]> {
  if (!ids.length) return [];
  const { data, error } = await supabaseAdmin.from("registrations").select(REG_COLS).in("id", ids).order("created_at");
  if (error) throw new Error(error.message);
  return hydrate((data ?? []) as RegRow[]);
}

/** Current roster: registrations for classes that are active in the current term. */
export async function currentRosterRows(): Promise<RosterRow[]> {
  const { data: classes, error: cErr } = await supabaseAdmin.from("class_schedule").select("id").eq("active", true);
  if (cErr) throw new Error(cErr.message);
  const ids = (classes ?? []).map((c: any) => c.id);
  if (!ids.length) return [];
  const { data, error } = await supabaseAdmin
    .from("registrations").select(REG_COLS).in("selected_class_id", ids)
    .neq("approval_status", "declined")
    .order("created_at").limit(5000);
  if (error) throw new Error(error.message);
  return hydrate((data ?? []) as RegRow[]);
}

async function sendAttempt(id: string, eventKey: string, attempts: number, registrationIds: string[], invoiceNumber: string | null) {
  const rows = await rosterRowsForRegistrations(registrationIds);
  const { enqueueTransactionalEmail } = await import("@/lib/email/internal-send.server");
  const next = attempts + 1;
  try {
    const res = await enqueueTransactionalEmail({
      templateName: "registration-roster",
      recipientEmail: STUDIO_NOTIFY_EMAIL,
      idempotencyKey: next === 1 ? eventKey : `${eventKey}:retry:${next}`,
      templateData: { rows, invoiceNumber },
    });
    await supabaseAdmin.from("registration_notifications").update({
      status: res.ok ? "queued" : "failed",
      attempts: next,
      last_message_id: res.ok ? res.messageId : null,
      last_error: res.ok ? null : res.reason,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    return res.ok;
  } catch (e) {
    await supabaseAdmin.from("registration_notifications").update({
      status: "failed", attempts: next, last_error: e instanceof Error ? e.message : "send failed",
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    return false;
  }
}

/**
 * Called only after registrations are stored. One notification per event key:
 * a repeat call for the same registration does nothing.
 */
export async function notifyStudioOfRegistration(args: {
  registrationIds: string[]; parentId: string; invoiceId: string | null; invoiceNumber: string | null;
}) {
  if (!args.registrationIds.length) return;
  const eventKey = `registration:${args.invoiceId ?? [...args.registrationIds].sort()[0]}`;
  const { data: claimed, error } = await supabaseAdmin
    .from("registration_notifications")
    .insert({
      event_key: eventKey, parent_id: args.parentId, invoice_id: args.invoiceId,
      registration_ids: args.registrationIds, recipient: STUDIO_NOTIFY_EMAIL, status: "pending",
    })
    .select("id")
    .maybeSingle();
  if (error || !claimed) return; // already claimed (duplicate) or table unavailable
  await sendAttempt(claimed.id, eventKey, 0, args.registrationIds, args.invoiceNumber);
}

/** Delivery state merged from the email log. */
export async function listNotifications(limit = 50) {
  const { data } = await supabaseAdmin
    .from("registration_notifications").select("*").order("created_at", { ascending: false }).limit(limit);
  const rows = data ?? [];
  const msgIds = rows.map((r: any) => r.last_message_id).filter(Boolean);
  const { data: logs } = msgIds.length
    ? await supabaseAdmin.from("email_send_log").select("message_id, status, error_message, created_at").in("message_id", msgIds).order("created_at", { ascending: false })
    : { data: [] as any[] };
  const latest = new Map<string, any>();
  for (const l of logs ?? []) if (!latest.has(l.message_id)) latest.set(l.message_id, l);
  return rows.map((r: any) => {
    const log = r.last_message_id ? latest.get(r.last_message_id) : null;
    const delivery = r.status === "failed" ? "failed" : log?.status === "sent" ? "sent" : log && ["failed", "dlq", "bounced", "suppressed"].includes(log.status) ? "failed" : "sending";
    return {
      id: r.id as string, created_at: r.created_at as string, attempts: r.attempts as number,
      registration_count: (r.registration_ids ?? []).length as number,
      delivery, error: (r.last_error ?? log?.error_message ?? null) as string | null,
    };
  });
}

export async function retryNotification(id: string) {
  const [item] = (await listNotifications(500)).filter((n) => n.id === id);
  if (!item) throw new Error("Notification not found");
  if (item.delivery !== "failed") throw new Error("Only failed notifications can be resent");
  const { data: row } = await supabaseAdmin.from("registration_notifications").select("*").eq("id", id).single();
  const r: any = row;
  let invoiceNumber: string | null = null;
  if (r.invoice_id) {
    const { data: inv } = await supabaseAdmin.from("invoices").select("invoice_number").eq("id", r.invoice_id).maybeSingle();
    invoiceNumber = (inv as any)?.invoice_number ?? null;
  }
  const ok = await sendAttempt(id, r.event_key, r.attempts, r.registration_ids ?? [], invoiceNumber);
  return { ok };
}
