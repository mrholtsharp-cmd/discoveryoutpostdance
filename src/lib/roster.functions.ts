import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function ensureAdmin(context: { supabase: any; userId: string }) {
  const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!ok) throw new Error("Forbidden");
}

/** Admin: cumulative roster for current-term classes, as CSV text. */
export const exportCurrentRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context);
    const { currentRosterRows } = await import("./registration-roster.server");
    const { rosterToCsv } = await import("./registration-roster");
    const rows = await currentRosterRows();
    return { csv: rosterToCsv(rows), count: rows.length };
  });

export const listRegistrationNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context);
    const { listNotifications } = await import("./registration-roster.server");
    return listNotifications(50);
  });

export const retryRegistrationNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { retryNotification } = await import("./registration-roster.server");
    return retryNotification(data.id);
  });
