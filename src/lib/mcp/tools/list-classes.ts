import { defineTool } from "@lovable.dev/mcp-js";
import { TERM_CUTOVER_RELEASED } from "../../terms";
import { supabaseForUser, textResult, errorResult, requireAuth } from "../supabase";

export default defineTool({
  name: "list_classes",
  title: "List classes",
  description: "List the current dance class schedule (day, time, instructor, age group, monthly tuition).",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const unauth = requireAuth(ctx);
    if (unauth) return unauth;
    const supabase = supabaseForUser(ctx);
    const cols = "id, class_name, day, time, instructor, age_group, capacity, monthly_tuition_cents, semester_tuition_cents";
    // After cutover: archived classes are left out; schedule-only classes (Ross)
    // are listed without prices and marked not open for registration.
    let q: any = supabase.from("class_schedule").select(TERM_CUTOVER_RELEASED ? `${cols}, active, registration_open` : cols);
    if (TERM_CUTOVER_RELEASED) q = q.eq("active", true);
    const { data, error } = await q.order("day").order("time");
    if (error) return errorResult(error.message);
    const classes = ((data ?? []) as any[]).map(({ active: _a, ...c }) =>
      c.registration_open === false
        ? { ...c, monthly_tuition_cents: null, semester_tuition_cents: null, schedule_only: true }
        : c);
    return textResult({ classes });
  },
});