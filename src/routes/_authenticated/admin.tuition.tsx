import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NEXT_SEASON_DRAFT as D, stagedClassLabel } from "@/lib/next-season-draft";
import { SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS, cashDiscountPerClassCents } from "@/lib/cash-discount";
import { REGISTRATION_FEE_CENTS, RECITAL_FEE_CENTS, CASH_DISCOUNT_PER_CLASS_CENTS, SEMESTER_MONTHS, centsToUSD } from "@/lib/business";

// Owner-facing overview. The old tuition_items list (with Stripe reference codes)
// is kept in the database but no longer edited here: nothing families see or pay reads it.
export const Route = createFileRoute("/_authenticated/admin/tuition")({
  head: () => ({ meta: [{ title: "Admin · Fees — Discovery Outpost" }] }),
  component: AdminFeesPage,
});

function AdminFeesPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl">Fees</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">Where each price comes from, and where to change it.</p>
      </div>

      <Card className="p-5 space-y-2">
        <h2 className="font-display text-xl">Class prices</h2>
        <p className="text-sm text-muted-foreground">
          Monthly and semester prices are set on each class. They show on the public Tuition page and are used for new
          registrations and new invoices. Families pay monthly for {SEMESTER_MONTHS} months, or once per semester.
        </p>
        <Button asChild className="rounded-full"><Link to="/admin/classes">Edit classes &amp; prices</Link></Button>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="font-display text-xl">Studio fees — current billing</h2>
        <ul className="text-sm divide-y divide-border">
          <li className="flex justify-between py-2"><span>Registration fee (per student, per semester)</span><span className="font-semibold">{centsToUSD(REGISTRATION_FEE_CENTS)}</span></li>
          <li className="flex justify-between py-2"><span>Recital fee (per student)</span><span className="font-semibold">{centsToUSD(RECITAL_FEE_CENTS)}</span></li>
          <li className="flex justify-between py-2"><span>Cash discount, monthly plan (per class, per month invoice)</span><span className="font-semibold">−{centsToUSD(CASH_DISCOUNT_PER_CLASS_CENTS)}</span></li>
          <li className="flex justify-between py-2"><span>Cash discount, semester plan (per class)</span><span className="font-semibold">−{centsToUSD(SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS)}</span></li>
        </ul>
        <p className="text-xs text-muted-foreground">Cash prices are the online price minus these discounts, for new registration invoices and monthly renewals. These fees are fixed for now. To change one, ask for it in chat and it will be updated for future invoices.</p>
      </Card>


      <Card className="p-5 space-y-2 border-destructive/60 bg-destructive/5">
        <h2 className="font-display text-lg">Before you publish: cash discount change</h2>
        <p className="text-sm">The semester-plan cash discount of {centsToUSD(SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS)} per class is in the code, not tied to the new schedule. Publishing turns it on for <strong>every</strong> new semester-plan cash registration, including the classes currently on file. The monthly plan stays at {centsToUSD(CASH_DISCOUNT_PER_CLASS_CENTS)} per class. Invoices already created don't change.</p>
      </Card>

      <Card className="p-5 space-y-3 border-amber-500/60 bg-amber-50/50 dark:bg-amber-950/20">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">Staged — pending review, not live</span>
          <h2 className="font-display text-xl">{D.day} schedule: {D.label}</h2>
          <p className="text-sm text-muted-foreground">Confirmed list, shown only in the preview for review. The live Schedule and Tuition pages, registration and invoices still use the class list on the Classes &amp; prices screen. Overlapping times are intentional (several teachers and rooms). Ross appears on the Schedule only, not in registration or tuition.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground border-b border-border"><tr><th className="py-1 pr-3">Time</th><th className="py-1 pr-3">Class</th><th className="py-1 pr-3">Length</th><th className="py-1 pr-3">Monthly online / cash</th><th className="py-1 pr-3">Semester online / cash</th><th className="py-1">Registration</th></tr></thead>
            <tbody>{D.classes.map((c) => (
              <tr key={c.time + c.name + c.age_group} className="border-b border-border/60"><td className="py-1 pr-3 whitespace-nowrap">{c.time}</td><td className="py-1 pr-3">{stagedClassLabel(c)}</td><td className="py-1 pr-3">{c.minutes === 30 ? "30 min" : "1 hour"}</td>
                <td className="py-1 pr-3">{c.monthly_online_cents != null ? `${centsToUSD(c.monthly_online_cents)} / ${centsToUSD(c.monthly_online_cents - cashDiscountPerClassCents("monthly"))}` : "—"}</td>
                <td className="py-1 pr-3">{c.semester_online_cents != null ? `${centsToUSD(c.semester_online_cents)} / ${centsToUSD(c.semester_online_cents - cashDiscountPerClassCents("semester"))}` : "—"}</td>
                <td className="py-1">{c.registrable ? "Yes" : "Schedule only"}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <ul className="text-sm space-y-1">
          <li>Registration fee ${D.fees.registration}, recital fee ${D.fees.recital}. {D.notes}</li>
          <li className="text-muted-foreground">Online invoice = credit/debit card through Stripe. Venmo, Cash App and PayPal are separate and don't go through Stripe.</li>
          <li className="text-muted-foreground">Going live means replacing the Tuesday/Thursday classes in the class list with these. That changes live data, so it's a separate step after you approve this preview.</li>
        </ul>
      </Card>

      <p className="text-xs text-muted-foreground">Any price change affects future invoices only. Invoices already created or paid keep their original amounts.</p>
    </section>
  );
}
