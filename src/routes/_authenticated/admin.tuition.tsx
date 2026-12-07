import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
        <h2 className="font-display text-xl">Studio fees</h2>
        <ul className="text-sm divide-y divide-border">
          <li className="flex justify-between py-2"><span>Registration fee (per student, per semester)</span><span className="font-semibold">{centsToUSD(REGISTRATION_FEE_CENTS)}</span></li>
          <li className="flex justify-between py-2"><span>Recital fee (per student)</span><span className="font-semibold">{centsToUSD(RECITAL_FEE_CENTS)}</span></li>
          <li className="flex justify-between py-2"><span>Cash discount (per class)</span><span className="font-semibold">−{centsToUSD(CASH_DISCOUNT_PER_CLASS_CENTS)}</span></li>
        </ul>
        <p className="text-xs text-muted-foreground">These are fixed for now. To change one, ask for it in chat and it will be updated for future invoices.</p>
      </Card>

      <p className="text-xs text-muted-foreground">Any price change affects future invoices only. Invoices already created or paid keep their original amounts.</p>
    </section>
  );
}
