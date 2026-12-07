import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { isPreviewHostname } from "@/lib/preview-host";
import { NEXT_SEASON_DRAFT as D, stagedScheduleRows, stagedTuitionRows, stagedClassLabel } from "@/lib/next-season-draft";
import { centsToUSD } from "@/lib/business";
import { cashDiscountPerClassCents } from "@/lib/cash-discount";

function useIsPreview() {
  const [v, setV] = useState(false);
  useEffect(() => setV(isPreviewHostname(window.location.hostname)), []);
  return v;
}

const Banner = () => (
  <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
    Preview only — pending review, not on the live site or in registration
  </span>
);

export function StagedSchedulePreview() {
  if (!useIsPreview()) return null;
  return (
    <Card data-testid="staged-schedule" className="mt-8 p-6 border-2 border-amber-500/60 bg-amber-50/50 dark:bg-amber-950/20">
      <Banner />
      <h2 className="font-display text-2xl mt-1">{D.day} schedule, {D.label}</h2>
      <p className="text-sm text-muted-foreground">Some classes overlap because they run in different rooms with different teachers.</p>
      <ul className="mt-3 space-y-2">
        {stagedScheduleRows().map((c) => (
          <li key={c.time + c.name + c.age_group} className="flex justify-between gap-4 border-b border-border/60 pb-2 last:border-0">
            <span className="min-w-0">{stagedClassLabel(c)}</span>
            <span className="text-muted-foreground shrink-0">{c.time}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function StagedTuitionPreview() {
  if (!useIsPreview()) return null;
  return (
    <Card data-testid="staged-tuition" className="mt-8 p-6 border-2 border-amber-500/60 bg-amber-50/50 dark:bg-amber-950/20">
      <Banner />
      <h2 className="font-display text-2xl mt-1">Tuition, {D.label}</h2>
      <table className="mt-3 w-full text-sm">
        <thead className="text-left text-muted-foreground border-b border-border">
          <tr><th className="py-1 pr-3">Class</th><th className="py-1 pr-3">Monthly (online / cash)</th><th className="py-1">Semester (online / cash)</th></tr>
        </thead>
        <tbody>
          {stagedTuitionRows().map((c) => (
            <tr key={c.time + c.name + c.age_group} className="border-b border-border/60">
              <td className="py-1 pr-3">{stagedClassLabel(c)}</td>
              <td className="py-1 pr-3">{centsToUSD(c.monthly_online_cents!)} / {centsToUSD(c.monthly_online_cents! - cashDiscountPerClassCents("monthly"))}</td>
              <td className="py-1">{centsToUSD(c.semester_online_cents!)} / {centsToUSD(c.semester_online_cents! - cashDiscountPerClassCents("semester"))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted-foreground">Registration fee ${D.fees.registration}, recital fee ${D.fees.recital}. {D.notes}</p>
    </Card>
  );
}
