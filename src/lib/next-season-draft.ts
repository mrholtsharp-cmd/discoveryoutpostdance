// OWNER-PROVIDED DRAFT — NOT ACTIVE. Reference only; nothing in registration,
// invoicing or checkout reads this file. Year and overlaps unconfirmed; times are
// kept exactly as the owner supplied them (overlaps intentionally not resolved).
export const NEXT_SEASON_DRAFT = {
  label: "January 6 – April 28 (year to be confirmed)",
  day: "Wednesday",
  classes: [
    { time: "12:30–1:00", name: "Ross", length: "30 min", cash: null, online: null },
    { time: "1:00–1:30", name: "Littles Movement", length: "30 min", cash: 25, online: 30 },
    { time: "1:00–2:00", name: "Dance (ages 5–6)", length: "1 hour", cash: 30, online: 35 },
    { time: "1:30–2:30", name: "Dance (ages 7–9)", length: "1 hour", cash: 30, online: 35 },
    { time: "2:00–3:00", name: "Dance (ages 9–12)", length: "1 hour", cash: 30, online: 35 },
    { time: "3:00–3:30", name: "Musical Theater Dance", length: "30 min", cash: 25, online: 30 },
    { time: "3:30–4:00", name: "Adult Ladies Tap", length: "30 min", cash: 25, online: 30 },
    { time: "4:00–4:30", name: "Adult Ladies Jazz", length: "30 min", cash: 25, online: 30 },
    { time: "4:30–5:30", name: "After School Dance", length: "1 hour", cash: 30, online: 35 },
  ] as Array<{ time: string; name: string; length: string; cash: number | null; online: number | null }>,
  semester: [
    { length: "30-minute classes", cash: 100, online: 110 },
    { length: "1-hour classes", cash: 120, online: 130 },
  ],
  fees: { registration: 10, recital: 10 },
  notes: "This term includes an extra recital rehearsal and the recital.",
};
