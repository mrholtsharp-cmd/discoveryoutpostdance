import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { listClassesAdmin, upsertClassAdmin, deleteClassAdmin } from "@/lib/admin-v2.functions";
import { exportPdfReport } from "@/lib/admin-pdf";
import { toast } from "sonner";
import { centsToUSD } from "@/lib/business";
import { semesterCentsFor, dollarsToCents, centsToDollarInput } from "@/lib/class-pricing";
import { Label } from "@/components/ui/label";
import { TERM_CUTOVER_RELEASED } from "@/lib/terms";
import { Switch } from "@/components/ui/switch";
import { Search, Pencil, Trash2, Plus, Download } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/classes")({
  head: () => ({ meta: [{ title: "Classes — Admin" }] }),
  component: ClassesPage,
});

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

type Draft = {
  id?: string; day: string; class_name: string; time: string;
  capacity: number | null; sort_order: number;
  description: string | null; age_group: string | null;
  instructor: string | null; monthly_tuition_cents: number | null;
  semester_tuition_cents: number | null;
  monthlyText: string; semesterText: string;
  active?: boolean; registration_open?: boolean;
};

// Status of a class after the term cutover (before it every class is "Open").
function classStatus(c: { active?: boolean; registration_open?: boolean }): "Archived" | "Schedule only" | "Open" {
  if (!TERM_CUTOVER_RELEASED) return "Open";
  if (c.active === false) return "Archived";
  if (c.registration_open === false) return "Schedule only";
  return "Open";
}

const empty: Draft = {
  day: "Monday", class_name: "", time: "", capacity: null, sort_order: 0,
  description: null, age_group: null, instructor: null, monthly_tuition_cents: null,
  semester_tuition_cents: null, monthlyText: "", semesterText: "",
  ...(TERM_CUTOVER_RELEASED ? { active: true, registration_open: true } : {}),
};

function toPayload(d: Draft) {
  const { monthlyText, semesterText, ...rest } = d;
  return { ...rest, monthly_tuition_cents: dollarsToCents(monthlyText), semester_tuition_cents: dollarsToCents(semesterText) };
}

function priceInvalid(t: string) { const c = dollarsToCents(t); return c !== null && Number.isNaN(c); }

function ClassesPage() {
  const qc = useQueryClient();
  const list = useServerFn(listClassesAdmin);
  const upsert = useServerFn(upsertClassAdmin);
  const del = useServerFn(deleteClassAdmin);

  const classes = useQuery({ queryKey: ["admin-classes"], queryFn: () => list() });
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [edit, setEdit] = useState<Draft | null>(null);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const rows = classes.data ?? [];
    if (!t) return rows;
    return rows.filter((c: any) =>
      [c.class_name, c.day, c.instructor, c.age_group, c.time].filter(Boolean).join(" ").toLowerCase().includes(t),
    );
  }, [classes.data, q]);

  const saveM = useMutation({
    mutationFn: (d: Draft) => upsert({ data: toPayload(d) }),
    onSuccess: () => {
      toast.success("Class saved");
      setEdit(null);
      qc.invalidateQueries({ queryKey: ["admin-classes"] });
      qc.invalidateQueries({ queryKey: ["admin-overview-v2"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delM = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      toast.success("Class deleted");
      qc.invalidateQueries({ queryKey: ["admin-classes"] });
      qc.invalidateQueries({ queryKey: ["admin-overview-v2"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function exportPdf() {
    exportPdfReport({
      title: "Classes Report",
      filename: `classes-${new Date().toISOString().slice(0,10)}.pdf`,
      columns: ["Day","Class","Time","Age group","Instructor","Capacity","Monthly","Semester"],
      rows: filtered.map((c: any) => [
        c.day, c.class_name, c.time, c.age_group ?? "", c.instructor ?? "",
        c.capacity ?? "",
        c.monthly_tuition_cents != null ? centsToUSD(c.monthly_tuition_cents) : "",
        semesterCentsFor(c) != null ? centsToUSD(semesterCentsFor(c)!) : "",
      ]),
    });
  }

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl">Classes &amp; prices</h1>
          <p className="text-sm text-muted-foreground max-w-xl">Saving a change here updates the public Schedule page, the Tuition page and which classes families can register for right away. Price changes are used for invoices created after you save; invoices already created or paid keep their original amounts.</p>
          <p className="text-sm text-muted-foreground">{filtered.length} of {classes.data?.length ?? 0}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportPdf} className="rounded-full"><Download className="h-4 w-4" /> Export PDF</Button>
          <Button onClick={() => setEdit({ ...empty })} className="rounded-full"><Plus className="h-4 w-4" /> New class</Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search classes…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {TERM_CUTOVER_RELEASED && (
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Switch checked={showArchived} onCheckedChange={setShowArchived} /> Show archived classes from past terms
        </label>
      )}

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b border-border bg-muted/30">
              <tr>
                <th className="py-2 px-4">Day</th>
                <th className="py-2 px-4">Class</th>
                <th className="py-2 px-4">Time</th>
                <th className="py-2 px-4">Age</th>
                <th className="py-2 px-4">Instructor</th>
                <th className="py-2 px-4">Capacity</th>
                <th className="py-2 px-4">Monthly</th>
                <th className="py-2 px-4">Semester</th>
                {TERM_CUTOVER_RELEASED && <th className="py-2 px-4">Status</th>}
                <th className="py-2 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.filter((c: any) => showArchived || classStatus(c) !== "Archived").map((c: any) => (
                <tr key={c.id} className="border-b border-border/60">
                  <td className="py-2 px-4">{c.day}</td>
                  <td className="py-2 px-4 font-medium">{c.class_name}</td>
                  <td className="py-2 px-4 text-muted-foreground">{c.time}</td>
                  <td className="py-2 px-4 text-muted-foreground">{c.age_group ?? "—"}</td>
                  <td className="py-2 px-4 text-muted-foreground">{c.instructor ?? "—"}</td>
                  <td className="py-2 px-4">{c.capacity ?? "—"}</td>
                  <td className="py-2 px-4">{c.monthly_tuition_cents != null ? centsToUSD(c.monthly_tuition_cents) : <span className="text-destructive">Not set</span>}</td>
                  <td className="py-2 px-4">{semesterCentsFor(c) != null ? <>{centsToUSD(semesterCentsFor(c)!)}{c.semester_tuition_cents == null && <span className="text-xs text-muted-foreground"> (4 × monthly)</span>}</> : "—"}</td>
                  {TERM_CUTOVER_RELEASED && <td className="py-2 px-4 text-xs">{classStatus(c) === "Archived" ? <span className="text-muted-foreground">Archived (past term, kept for history)</span> : classStatus(c) === "Schedule only" ? "Schedule only (no registration or tuition)" : "Open for registration"}</td>}
                  <td className="py-2 px-4 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setEdit({
                      id: c.id, day: c.day, class_name: c.class_name, time: c.time,
                      capacity: c.capacity, sort_order: c.sort_order ?? 0,
                      description: c.description, age_group: c.age_group,
                      instructor: c.instructor, monthly_tuition_cents: c.monthly_tuition_cents,
                      semester_tuition_cents: c.semester_tuition_cents ?? null,
                      monthlyText: centsToDollarInput(c.monthly_tuition_cents),
                      semesterText: centsToDollarInput(c.semester_tuition_cents),
                      ...(TERM_CUTOVER_RELEASED ? { active: c.active !== false, registration_open: c.registration_open !== false } : {}),
                    })}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Delete ${c.class_name}?`)) delM.mutate(c.id); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="py-4 px-4 text-muted-foreground text-sm text-center">{classes.isLoading ? "Loading classes…" : classes.isError ? "Couldn't load classes. Please refresh the page." : q ? "No classes match your search." : "No classes yet. Use \"New class\" to add one."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Edit class" : "New class"}</DialogTitle>
            <DialogDescription>Changes show on the public Schedule and Tuition pages right away.</DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1"><Label>Day</Label>
                <Select value={edit.day} onValueChange={(v) => setEdit({ ...edit, day: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{DAYS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select></div>
                <div className="grid gap-1"><Label htmlFor="cls-time">Time</Label>
                <Input id="cls-time" value={edit.time} onChange={(e) => setEdit({ ...edit, time: e.target.value })} placeholder="e.g. 4:00 - 5:00 PM" /></div>
              </div>
              <div className="grid gap-1"><Label htmlFor="cls-name">Class name</Label>
              <Input id="cls-name" value={edit.class_name} onChange={(e) => setEdit({ ...edit, class_name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1"><Label htmlFor="cls-age">Age group</Label>
                <Input id="cls-age" value={edit.age_group ?? ""} onChange={(e) => setEdit({ ...edit, age_group: e.target.value || null })} /></div>
                <div className="grid gap-1"><Label htmlFor="cls-teacher">Teacher</Label>
                <Input id="cls-teacher" value={edit.instructor ?? ""} onChange={(e) => setEdit({ ...edit, instructor: e.target.value || null })} /></div>
              </div>
              <div className="grid gap-1 max-w-[50%]"><Label htmlFor="cls-cap">Class size limit (spots)</Label>
              <Input id="cls-cap" type="number" min={0} value={edit.capacity ?? ""} onChange={(e) => setEdit({ ...edit, capacity: e.target.value === "" ? null : Number(e.target.value) })} placeholder="No limit" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1"><Label htmlFor="cls-monthly">Monthly price ($ per month)</Label>
                <Input id="cls-monthly" inputMode="decimal" value={edit.monthlyText} onChange={(e) => setEdit({ ...edit, monthlyText: e.target.value })} placeholder="e.g. 35" /></div>
                <div className="grid gap-1"><Label htmlFor="cls-semester">Semester price ($ one payment)</Label>
                <Input id="cls-semester" inputMode="decimal" value={edit.semesterText} onChange={(e) => setEdit({ ...edit, semesterText: e.target.value })} placeholder={dollarsToCents(edit.monthlyText) ? `Blank = ${centsToUSD(dollarsToCents(edit.monthlyText)! * 4)} (4 × monthly)` : "Blank = 4 × monthly"} /></div>
              </div>
              {(priceInvalid(edit.monthlyText) || priceInvalid(edit.semesterText)) && <p className="text-sm text-destructive">Enter prices as numbers, like 35 or 35.50.</p>}
              <p className="text-xs text-muted-foreground rounded-md bg-muted/40 p-2">When you save, the public Schedule and Tuition pages and registration update right away. New prices are used for invoices created after saving; existing invoices don't change.</p>
              {TERM_CUTOVER_RELEASED && (
                <div className="grid gap-2 rounded-md border border-border p-2 text-sm">
                  <label className="flex items-center gap-2"><Switch checked={edit.active !== false} onCheckedChange={(v) => setEdit({ ...edit, active: v })} /> Show on the public schedule (off = archived)</label>
                  <label className="flex items-center gap-2"><Switch checked={edit.registration_open !== false} onCheckedChange={(v) => setEdit({ ...edit, registration_open: v })} /> Open for registration and tuition (off = schedule only)</label>
                </div>
              )}
              <Textarea value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value || null })} placeholder="Description (shown to families)" rows={3} />
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={!edit?.class_name || !edit?.time || saveM.isPending || (!!edit && (priceInvalid(edit.monthlyText) || priceInvalid(edit.semesterText)))} onClick={() => edit && saveM.mutate(edit)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}