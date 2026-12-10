// STAGED SCHEDULE — owner-confirmed list for Jan 6 – Apr 28, 2027 (all Wednesdays).
// Not live: the live schedule, registration and invoices still read the class list
// in the database. Shown only on preview hosts (see preview-host.ts) for review.
// Overlapping times are intentional (several teachers and rooms).
// `registrable: false` = shown on the Schedule page only, never in registration or tuition.
export type StagedClass = {
  time: string;
  name: string;
  age_group: string | null;
  minutes: 30 | 60;
  registrable: boolean;
  monthly_online_cents: number | null;
  semester_online_cents: number | null;
};

const p30 = { minutes: 30 as const, registrable: true, monthly_online_cents: 3500, semester_online_cents: 11000 };
const p30lower = { ...p30, monthly_online_cents: 3000 };
const p60 = { minutes: 60 as const, registrable: true, monthly_online_cents: 3500, semester_online_cents: 13000 };

export const NEXT_SEASON_DRAFT = {
  label: "Jan 6–Apr 28, 2027",
  day: "Wednesday",
  classes: [
    { time: "12:30 PM – 1:00 PM", name: "Ross", age_group: null, minutes: 30, registrable: false, monthly_online_cents: null, semester_online_cents: null },
    { time: "1:00 PM – 1:30 PM", name: "Littles Movement", age_group: null, ...p30 },
    { time: "1:00 PM – 2:00 PM", name: "Dance", age_group: "5–6", ...p60 },
    { time: "1:30 PM – 2:30 PM", name: "Dance", age_group: "7–9", ...p60 },
    { time: "2:00 PM – 3:00 PM", name: "Dance", age_group: "9–12", ...p60 },
    { time: "3:00 PM – 3:30 PM", name: "Musical Theater Dance", age_group: null, ...p30lower },
    { time: "3:30 PM – 4:00 PM", name: "Adult Ladies Tap", age_group: null, ...p30lower },
    { time: "4:00 PM – 4:30 PM", name: "Adult Ladies Jazz", age_group: null, ...p30lower },
    { time: "4:30 PM – 5:30 PM", name: "After School Dance", age_group: null, ...p60 },
  ] as StagedClass[],
  fees: { registration: 10, recital: 10 },
  notes: "This term includes an extra recital rehearsal and the recital.",
};

export const stagedScheduleRows = () => NEXT_SEASON_DRAFT.classes;
export const stagedTuitionRows = () => NEXT_SEASON_DRAFT.classes.filter((c) => c.registrable);
export const stagedClassLabel = (c: StagedClass) => (c.age_group ? `${c.name} (ages ${c.age_group})` : c.name);
