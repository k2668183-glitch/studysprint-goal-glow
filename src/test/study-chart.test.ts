import { describe, expect, it } from "vitest";
import { studyChartRows } from "@/lib/study-chart";
import { type Session } from "@/lib/study";

describe("subject chart totals", () => {
  it("keeps each subject's minutes separate within a daily stack", () => {
    const sessions: Session[] = [
      { id: "a", date: "2026-12-08", subject: "Computer Science", minutes: 35, confidence: 3, notes: "" },
      { id: "b", date: "2026-12-08", subject: "Mathematics", minutes: 50, confidence: 3, notes: "" },
      { id: "c", date: "2026-12-08", subject: "computer science", minutes: 10, confidence: 3, notes: "" },
    ];
    const chart = studyChartRows(sessions, "2026-12-08", "week");
    const row = chart.rows.find((item) => item.date === "2026-12-08");
    const computer = chart.subjects.find((item) => item.subject === "Computer Science");
    const math = chart.subjects.find((item) => item.subject === "Mathematics");
    expect(chart.rows).toHaveLength(7);
    expect(computer && row?.[computer.key]).toBe(45);
    expect(math && row?.[math.key]).toBe(50);
    const edited = studyChartRows(sessions.map((item) => item.id === "b" ? { ...item, minutes: 60 } : item), "2026-12-08", "today");
    expect(edited.subjects.find((item) => item.subject === "Mathematics")?.minutes).toBe(60);
    expect(studyChartRows(sessions.filter((item) => item.id !== "a"), "2026-12-08", "today").subjects.find((item) => item.subject === "Computer Science")?.minutes).toBe(10);
  });
});