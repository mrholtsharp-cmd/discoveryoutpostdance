import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { exportCurrentRoster, listRegistrationNotifications, retryRegistrationNotification } from "@/lib/roster.functions";

const deliveryLabel: Record<string, { text: string; cls: string }> = {
  sent: { text: "Delivered to studio inbox", cls: "text-green-700" },
  sending: { text: "Sending…", cls: "text-amber-700" },
  failed: { text: "Not delivered", cls: "text-red-700" },
};

export function StudioRosterPanel() {
  const exportFn = useServerFn(exportCurrentRoster);
  const listFn = useServerFn(listRegistrationNotifications);
  const retryFn = useServerFn(retryRegistrationNotification);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const list = useQuery({ queryKey: ["registration-notifications"], queryFn: () => listFn() });
  const retry = useMutation({
    mutationFn: (id: string) => retryFn({ data: { id } }),
    onSuccess: (r) => { toast[r.ok ? "success" : "error"](r.ok ? "Resent to the studio inbox" : "Still couldn't send — try again later"); qc.invalidateQueries({ queryKey: ["registration-notifications"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const download = async () => {
    setBusy(true);
    try {
      const { csv, count } = await exportFn();
      const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `current-roster-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${count} registration${count === 1 ? "" : "s"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    } finally { setBusy(false); }
  };

  const items = list.data ?? [];
  return (
    <Card className="mt-8 p-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl">Current roster</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Every registration for this term's classes, with plan, cash or online price and amount due. Opens in any spreadsheet.
          </p>
        </div>
        <Button onClick={download} disabled={busy} className="shrink-0">
          <Download className="h-4 w-4" /> {busy ? "Preparing…" : "Download roster"}
        </Button>
      </div>
      <h3 className="mt-6 text-sm font-semibold">Registration emails to the studio</h3>
      {list.isLoading ? <p className="text-sm text-muted-foreground mt-2">Loading…</p>
        : list.isError ? <p className="text-sm text-red-700 mt-2">Couldn't load email status.</p>
        : items.length === 0 ? <p className="text-sm text-muted-foreground mt-2">No registration emails yet. One is sent to the studio after each new registration.</p>
        : (
          <ul className="mt-2 divide-y text-sm">
            {items.slice(0, 10).map((n) => {
              const d = deliveryLabel[n.delivery] ?? deliveryLabel.sending;
              return (
                <li key={n.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                  <div className="min-w-0">
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                    <span className="text-muted-foreground"> · {n.registration_count} class{n.registration_count === 1 ? "" : "es"} · </span>
                    <span className={d.cls}>{d.text}</span>
                  </div>
                  {n.delivery === "failed" && (
                    <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(n.id)}>
                      <RotateCw className="h-3 w-3" /> Resend
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
    </Card>
  );
}
