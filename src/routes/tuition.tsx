import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/site/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BUSINESS, REGISTRATION_FEE_CENTS, RECITAL_FEE_CENTS, CASH_DISCOUNT_PER_CLASS_CENTS, SEMESTER_MONTHS, centsToUSD } from "@/lib/business";
import { PaymentMethods } from "@/components/site/PaymentMethods";
import { useQuery } from "@tanstack/react-query";
import { listSchedule } from "@/lib/schedule.functions";
import { SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS } from "@/lib/cash-discount";
import { semesterCentsFor } from "@/lib/class-pricing";
import { LoadError } from "@/components/site/LoadError";

export const Route = createFileRoute("/tuition")({
  head: () => ({
    meta: [
      { title: "Tuition & Fees — Discovery Outpost" },
      { name: "description", content: "Monthly tuition, semester tuition, and one-time fees for Discovery Outpost dance classes." },
    ],
  }),
  component: TuitionPage,
});

function TuitionPage() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["schedule"],
    queryFn: () => listSchedule(),
    retry: 1,
  });
  // One card per class name (a class can meet on more than one day).
  const classes = Object.values(
    (data ?? []).filter((r: any) => r.registration_open !== false).reduce<Record<string, any>>((acc, r: any) => {
      const k = `${r.class_name}|${r.age_group ?? ""}`;
      if (!acc[k]) acc[k] = { ...r, days: [] as string[] };
      acc[k].days.push(`${r.day} ${r.time}`);
      return acc;
    }, {}),
  );
  return (
    <Layout>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="font-display text-4xl">Tuition & Fees</h1>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          Choose monthly or semester tuition during registration. Your invoice is created automatically after you enroll. Pay in cash at the studio, by card through the online invoice, or by Venmo, Cash App or PayPal.
        </p>

        <div className="mt-6 flex gap-3 flex-wrap">
          <Button asChild className="rounded-full">
            <Link to="/register">Register now</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/account">Parent portal</Link>
          </Button>
        </div>

        <Card role="status" className="mt-10 p-4 border-2 border-primary/50 bg-primary/10 text-sm">
          <strong>January 6 – April 28, 2027.</strong> Prices below are per class. Cash prices apply when you choose "Pay Cash at the Studio" during registration.
        </Card>

        <h2 className="mt-8 font-display text-2xl">Class Tuition</h2>
        <p className="mt-1 text-sm text-muted-foreground">Pay monthly for {SEMESTER_MONTHS} months (January–April), or once for the whole semester. The semester price is one flat price for the term.</p>
        {isError ? (
          <div className="mt-4"><LoadError title="We couldn't load class prices" message="Please try again in a moment." onRetry={() => refetch()} retrying={isFetching} /></div>
        ) : isLoading ? (
          <p className="mt-4 text-muted-foreground">Loading prices…</p>
        ) : classes.length === 0 ? (
          <Card className="mt-4 p-6 text-center text-muted-foreground">Class prices are not posted right now. Please contact us at {BUSINESS.phone ?? "the studio"} for details.</Card>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {classes.map((c: any) => {
              const sem = semesterCentsFor(c);
              return (
                <Card key={`${c.class_name}|${c.age_group ?? ""}`} className="p-6">
                  <h3 className="font-display text-lg">{c.class_name}</h3>
                  {c.age_group && <p className="text-sm text-muted-foreground">Ages {String(c.age_group).replace(/^ages?\s*/i, "")}</p>}
                  {c.monthly_tuition_cents != null ? (
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                      <div><dt className="text-muted-foreground">Monthly (online invoice / cash)</dt><dd className="text-lg font-semibold">{centsToUSD(c.monthly_tuition_cents)} / {centsToUSD(c.monthly_tuition_cents - CASH_DISCOUNT_PER_CLASS_CENTS)}<span className="text-sm font-normal">/mo</span></dd></div>
                      <div><dt className="text-muted-foreground">Semester (online invoice / cash)</dt><dd className="text-lg font-semibold">{sem != null ? `${centsToUSD(sem)} / ${centsToUSD(sem - SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS)}` : "—"}</dd></div>
                    </dl>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">Price coming soon — contact us.</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">{c.days.join(" · ")}</p>
                </Card>
              );
            })}
          </div>
        )}

        <h2 className="mt-12 font-display text-2xl">Fees & Discounts</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <PriceCard name="Registration Fee" price={centsToUSD(REGISTRATION_FEE_CENTS)} desc="Once per student per semester." />
          <PriceCard name="Recital Fee" price={centsToUSD(RECITAL_FEE_CENTS)} desc="Once per student." />
          <PriceCard name="Cash Discount" price={`−${centsToUSD(CASH_DISCOUNT_PER_CLASS_CENTS)} monthly / −${centsToUSD(SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS)} semester`} desc={`Per enrolled class when you choose "Pay Cash at the Studio" during registration: ${centsToUSD(CASH_DISCOUNT_PER_CLASS_CENTS)} off on the monthly plan, ${centsToUSD(SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS)} off on the semester plan.`} />
        </div>

        <Card className="mt-12 p-5 bg-muted/30">
          <h3 className="font-display text-lg">How billing works</h3>
          <ul className="mt-2 text-sm text-muted-foreground space-y-1 list-disc pl-5">
            <li>Registration automatically generates an invoice with all applicable fees.</li>
            <li>Choose monthly or semester tuition and whether to receive monthly or one semester invoice.</li>
            <li>Pay by cash at the studio, by credit/debit card through the online invoice, or separately by Cash App ($DOPAdance), Venmo (@DOPADance) or PayPal ({BUSINESS.email}).</li>
            <li>Registration fee is charged once per student per semester; recital fee is charged once per student.</li>
          </ul>
        </Card>

        <div className="mt-6">
          <PaymentMethods hideStripe variant="full" />
        </div>
      </section>
    </Layout>
  );
}

function PriceCard({ name, price, desc }: { name: string; price: string; desc?: string }) {
  return (
    <Card className="p-6 flex flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg">{name}</h3>
        <span className="text-lg font-semibold whitespace-nowrap">{price}</span>
      </div>
      {desc && <p className="mt-2 text-sm text-muted-foreground flex-1">{desc}</p>}
    </Card>
  );
}