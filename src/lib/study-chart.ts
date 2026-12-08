import { addDays, minutesBySubject, type Session } from "@/lib/study";

const SUBJECT_COLORS: Record<string, string> = {
  Physics: "var(--subject-physics)",
  Mathematics: "var(--subject-mathematics)",
  "Computer Science": "var(--subject-computer-science)",
  Chemistry: "var(--subject-chemistry)",
  English: "var(--subject-english)",
  Bengali: "var(--subject-bengali)",
};
const CUSTOM_COLORS = ["var(--subject-custom-1)", "var(--subject-custom-2)", "var(--subject-custom-3)"];

export function subjectColor(subject: string): string {
  const known = SUBJECT_COLORS[subject];
  if (known) return known;
  const hash = Array.from(subject).reduce((value, letter) => (value * 31 + letter.charCodeAt(0)) >>> 0, 0);
  return CUSTOM_COLORS[hash % CUSTOM_COLORS.length] ?? "var(--subject-custom-1)";
}

export function studyChartRows(sessions: Session[], today: string, range: "today" | "week") {
  const subjects = minutesBySubject(sessions).map((item, index) => ({ ...item, key: `subject${index}`, color: subjectColor(item.subject) }));
  const rows = Array.from({ length: range === "week" ? 7 : 1 }, (_, index) => {
    const date = addDays(today, range === "week" ? index - 6 : 0);
    const totals = minutesBySubject(sessions.filter((session) => session.date === date));
    const values: Record<string, number> = {};
    for (const subject of subjects) values[subject.key] = totals.find((item) => item.subject === subject.subject)?.minutes ?? 0;
    const row: Record<string, string | number> & { date: string; label: string } = { ...values, date, label: range === "week" ? new Date(`${date}T00:00`).toLocaleDateString("en", { weekday: "short" }) : "Today" };
    return row;
  });
  return { subjects, rows };
}