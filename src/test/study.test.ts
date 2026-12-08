import { describe, it, expect } from "vitest";
import { validateEntry, weakestSubject, buildAlerts, restoreSessions, sampleSessions, validDuration, validGoal, validDailyGoal, weeklyGoalWarning, dailyGoalAdvice, canRateFive, type Session } from "@/lib/study";

const today = "2026-12-07";
const base = { date: today, subject: "Physics", minutes: "30", confidence: 3, notes: "" };
const s = (p: Partial<Session>): Session => ({ id: Math.random().toString(), date: today, subject: "Physics", minutes: 30, confidence: 3, notes: "", ...p });

describe("validation", () => {
  it("rejects future and impossible dates", () => {
    expect(validateEntry({ ...base, date: "2026-12-08" }, today).date).toBeDefined();
    expect(validateEntry({ ...base, date: "2026-02-30" }, today).date).toBeDefined();
  });
  it("rejects blank subject and non-positive minutes", () => {
    expect(validateEntry({ ...base, subject: "  " }, today).subject).toBeDefined();
    expect(validateEntry({ ...base, minutes: "0" }, today).minutes).toBeDefined();
    expect(validateEntry({ ...base, minutes: "-5" }, today).minutes).toBeDefined();
    expect(validateEntry({ ...base, minutes: "" }, today).minutes).toBeDefined();
  });
  it("accepts a valid entry", () => expect(validateEntry(base, today)).toEqual({}));
});

describe("weakest subject", () => {
  it("high confidence with very few minutes can still be weakest", () => {
    const w = weakestSubject([s({ subject: "Math", minutes: 300, confidence: 3 }), s({ subject: "Physics", minutes: 10, confidence: 5 })]);
    expect(w?.subject).toBe("Physics");
  });
});

describe("alerts", () => {
  it("always includes weekly, daily and starter alerts before any study is logged", () => {
    const alerts = buildAlerts([], 10, today, 5);
    expect(alerts.map((a) => a.id)).toEqual(["goal", "daily", "starter"]);
    expect(alerts.find((a) => a.id === "goal")?.title).toContain("10.0");
    expect(alerts.find((a) => a.id === "daily")?.title).toContain("5.0");
  });
  it("flags subjects idle for 3+ days and clears after a new session", () => {
    const old = [s({ subject: "Chemistry", date: "2026-12-04" })];
    expect(buildAlerts(old, 10, today).some((a) => a.id === "in-Chemistry")).toBe(true);
    expect(buildAlerts([...old, s({ subject: "Chemistry" })], 10, today).some((a) => a.id === "in-Chemistry")).toBe(false);
  });
  it("shows remaining hours and consistency warning", () => {
    const a = buildAlerts([s({ minutes: 15, confidence: 5 })], 2, today);
    expect(a.find((x) => x.id === "goal")?.title).toContain("1.8");
    expect(a.some((x) => x.id === "cc-Physics")).toBe(true);
  });
});

describe("fresh start and timer", () => {
  it("starts with no study sessions when storage is empty or invalid", () => {
    expect(restoreSessions(null)).toEqual([]);
    expect(restoreSessions("broken")).toEqual([]);
  });
  it("restores saved study sessions", () => {
    const rows = [s({ minutes: 45 })];
    expect(restoreSessions(JSON.stringify(rows))).toEqual(rows);
  });
  it("removes legacy auto-loaded samples without deleting user sessions", () => {
    const own = s({ id: "user-session", minutes: 45 });
    const raw = JSON.stringify([...sampleSessions(today), own]);
    expect(restoreSessions(raw, false)).toEqual([own]);
    expect(restoreSessions(raw, true)).toHaveLength(11);
  });
  it("only creates samples when requested", () => {
    expect(sampleSessions(today).length).toBe(10);
    expect(sampleSessions(today).reduce((total, row) => total + row.minutes, 0)).toBe(385);
  });
  it("supports 15, 25, 45 and custom whole-minute durations", () => {
    for (const value of [5, 15, 25, 45, 32]) expect(validDuration(value)).toBe(true);
    for (const value of [0, -5, 1.5, 4, 4.99, 1441]) expect(validDuration(value)).toBe(false);
  });
  it("keeps weekly goals within 0.5 to 168 hours", () => {
    expect(validGoal(0.5)).toBe(true);
    expect(validGoal(168)).toBe(true);
    expect(validGoal(0)).toBe(false);
    expect(validGoal(169)).toBe(false);
  });
});

describe("goal advice and confidence preparation", () => {
  it("warns for weekly targets at or below 5 hours without blocking them", () => {
    expect(validGoal(5)).toBe(true);
    expect(weeklyGoalWarning(5)).not.toBe("");
    expect(weeklyGoalWarning(0.5)).not.toBe("");
    expect(weeklyGoalWarning(5.01)).toBe("");
  });
  it("warns below 1 daily hour and recognizes 5 hours as strong", () => {
    expect(dailyGoalAdvice(0.99)).not.toBe("");
    expect(dailyGoalAdvice(1)).toBe("");
    expect(dailyGoalAdvice(5)).not.toBe("");
    expect(dailyGoalAdvice(null)).toBe("");
    expect(validDailyGoal(0)).toBe(false);
    expect(validDailyGoal(0.5)).toBe(true);
    expect(validDailyGoal(24)).toBe(true);
    expect(validDailyGoal(24.1)).toBe(false);
  });
  it("blocks confidence 5 below 30 session minutes and 60 subject minutes", () => {
    expect(canRateFive(29, "Physics", [])).toBe(false);
    expect(canRateFive(30, "Physics", [])).toBe(true);
    expect(canRateFive(10, "Physics", [s({ minutes: 49 })])).toBe(false);
    expect(canRateFive(10, "Physics", [s({ minutes: 50 })])).toBe(true);
    expect(canRateFive(10, "Chemistry", [s({ minutes: 60 })])).toBe(false);
    expect(validateEntry({ ...base, minutes: "29", confidence: 5 }, today, []).confidence).toBeDefined();
    expect(validateEntry({ ...base, minutes: "29", confidence: 4 }, today, [])).toEqual({});
  });
  it("does not double-count the saved session when editing", () => {
    const rows = [s({ id: "edit", minutes: 60 }), s({ id: "other", minutes: 20 })];
    expect(canRateFive(20, "Physics", rows, "edit")).toBe(false);
    expect(validateEntry({ ...base, minutes: "20", confidence: 5 }, today, rows, "edit").confidence).toBeDefined();
  });
  it("recalculates daily and weekly alerts after edits, deletions and goal changes", () => {
    const rows = [s({ minutes: 60 }), s({ date: "2026-12-06", minutes: 60 })];
    const alerts = buildAlerts(rows, 5, today, 2);
    expect(alerts.find((a) => a.id === "goal")?.title).toContain("3.0");
    expect(alerts.find((a) => a.id === "daily")?.title).toContain("1.0");
    expect(buildAlerts([s({ minutes: 120 })], 2, today, 2).filter((a) => a.kind === "success")).toHaveLength(2);
    expect(buildAlerts([], 5, today, 2).find((a) => a.id === "daily")?.title).toContain("2.0");
    expect(buildAlerts(rows, 10, today, null).find((a) => a.id === "daily")?.title).toContain("optional");
  });
});
