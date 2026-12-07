import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LoadError } from "@/components/site/LoadError";
import { Layout } from "@/components/site/Layout";
import { Card } from "@/components/ui/card";
import { StagedSchedulePreview } from "@/components/site/StagedScheduleNotice";
import { listSchedule } from "@/lib/schedule.functions";

export const Route = createFileRoute("/schedule")({
  head: () => ({
    meta: [
      { title: "Class Schedule — Discovery Outpost" },
      { name: "description", content: "Class schedule for Tap, Jazz, and Ballet at Discovery Outpost Performing Arts Dance." },
      { property: "og:title", content: "Class Schedule — Discovery Outpost" },
      { property: "og:description", content: "Tap, Jazz, and Ballet class schedule." },
      { property: "og:url", content: "/schedule" },
    ],
    links: [{ rel: "canonical", href: "/schedule" }],
  }),
  component: SchedulePage,
});

function SchedulePage() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["schedule"],
    queryFn: () => listSchedule(),
    retry: 1,
  });
  const dayOrder = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const byDay = (data ?? []).reduce<Record<string, any[]>>((acc, r) => {
    (acc[r.day] ||= []).push(r); return acc;
  }, {});
  return (
    <Layout>
      <section className="mx-auto max-w-5xl px-6 py-20">
        <span className="text-xs uppercase tracking-[0.25em] text-primary">Class Schedule</span>
        <h1 className="font-display text-5xl sm:text-6xl mt-4">Class Schedule</h1>
        <div role="status" className="mt-6 rounded-md border-2 border-primary/50 bg-primary/10 p-4 text-sm max-w-2xl">
          <strong>The January – April schedule and prices are not posted yet.</strong> The classes below are the ones currently on file, not the coming season. Times are subject to change — contact the studio or register to confirm your spot.
        </div>
        <p className="mt-2 text-sm">
          <Link to="/tuition" className="text-primary underline underline-offset-4">Current tuition &amp; fees</Link>
          {" · "}
          <Link to="/register" className="text-primary underline underline-offset-4">Register</Link>
        </p>
        <StagedSchedulePreview />
        {isError ? (
          <div className="mt-12">
            <LoadError
              title="We couldn't load the class schedule"
              message="Please try again in a moment."
              onRetry={() => refetch()}
              retrying={isFetching}
            />
          </div>
        ) : isLoading ? (
          <p className="mt-12 text-muted-foreground">Loading schedule…</p>
        ) : dayOrder.filter((d) => byDay[d]).length === 0 ? (
          <Card className="mt-12 p-8 text-center border-border">
            <p className="text-muted-foreground">No classes scheduled yet. Please check back soon or contact us at (940) 249-5390.</p>
          </Card>
        ) : (
          <div className="mt-12 space-y-4">
            {dayOrder.filter((d) => byDay[d]).map((day) => (
              <Card key={day} className="p-6 border-border">
                <div className="grid sm:grid-cols-[180px_1fr] gap-4">
                  <div className="font-display text-2xl">{day}</div>
                  <ul className="space-y-2">
                    {byDay[day].map((r) => (
                      <li key={r.id} className="flex justify-between gap-4 border-b border-border/60 pb-2 last:border-0">
                        <span className="min-w-0">
                          <span className="block">{r.class_name}</span>
                          {(r.age_group || r.instructor) && (
                            <span className="block text-xs text-muted-foreground">
                              {[r.age_group && `Ages ${String(r.age_group).replace(/^ages?\s*/i, "")}`, r.instructor && `with ${r.instructor}`].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </span>
                        <span className="text-muted-foreground shrink-0">{r.time}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}