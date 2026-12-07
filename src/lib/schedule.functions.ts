import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TERM_CUTOVER_RELEASED, newClassTermFields } from "./terms";
import type { Tables } from "@/integrations/supabase/types";

export type ScheduleRow = Tables<"class_schedule"> & { active?: boolean; registration_open?: boolean; term_key?: string | null };

export const listSchedule = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let q: any = supabaseAdmin.from("class_schedule").select("*");
  // After cutover, retired classes (active=false) stay in the database for history but leave the public list.
  if (TERM_CUTOVER_RELEASED) q = q.eq("active", true);
  const { data, error } = await q
    .order("day", { ascending: true })
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as ScheduleRow[];
});

const entrySchema = z.object({
  id: z.string().uuid().optional(),
  day: z.string().min(1).max(20),
  class_name: z.string().min(1).max(80),
  time: z.string().min(1).max(40),
  sort_order: z.number().int().min(0).max(100),
  capacity: z.number().int().min(0).max(1000).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  age_group: z.string().max(60).nullable().optional(),
  instructor: z.string().max(120).nullable().optional(),
  monthly_tuition_cents: z.number().int().min(0).max(1_000_000).nullable().optional(),
});

async function ensureAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin, error: rpcError } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (isAdmin) return;

  if (rpcError) console.error("Admin role check failed:", rpcError.message);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: roleRow, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!roleRow) throw new Error("Forbidden");
}

export const upsertScheduleEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => entrySchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase.from("class_schedule").upsert(data.id ? data : { ...data, ...newClassTermFields() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteScheduleEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase.from("class_schedule").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });