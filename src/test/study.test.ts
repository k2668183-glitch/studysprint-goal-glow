import { describe, it, expect } from "vitest";
import { validateEntry, weakestSubject, subjectStrength, buildAlerts, restoreSessions, sampleSessions, validDuration, validGoal, validDailyGoal, weeklyGoalWarning, dailyGoalAdvice, needsConfidenceConfirmation, normalizeSubject, minutesBySubject, subjectStats, validGoalText, validDurationText, validateExam, restoreExam, studyStreak, type Session } from "@/lib/study";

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

describe("subject strength", () => {
  it("ranks lowest confidence before study minutes", () => {
    const w = weakestSubject([s({ subject: "Math", minutes: 300, confidence: 3 }), s({ subject: "Physics", minutes: 10, confidence: 5 })]);
    expect(w?.subject).toBe("Math");
  });
  it("uses lowest total minutes only when average confidence ties", () => {
    const rows = [s({ subject: "Math", minutes: 300, confidence: 3 }), s({ subject: "Physics", minutes: 10, confidence: 3 })];
    expect(weakestSubject(rows)?.subject).toBe("Physics");
    expect(weakestSubject([...rows].reverse())?.subject).toBe("Physics");
  });
  it("averages normalized subject sessions without weighting confidence by minutes", () => {
    const result = subjectStrength([s({ subject: " physics ", confidence: 2, minutes: 300 }), s({ subject: "PHYSICS", confidence: 3, minutes: 10 })]);
    expect(result).toMatchObject({ state: "weak", count: 1, subject: { subject: "Physics", avgConfidence: 2.5, minutes: 310 } });
  });
  it("classifies the exact confidence boundaries", () => {
    for (const [ratings, state] of [[[1, 2], "weak"], [[2, 3], "weak"], [[2, 3, 3], "revision"], [[3], "revision"], [[3, 4, 4], "revision"], [[3, 5], "strong"], [[4], "strong"], [[5], "strong"]] as const) {
      expect(subjectStrength(ratings.map((confidence) => s({ confidence }))).state).toBe(state);
    }
  });
  it("never returns a weak subject when all averages are at least four, even with little time", () => {
    const rows = [s({ subject: "Math", minutes: 300, confidence: 4 }), s({ subject: "Physics", minutes: 1, confidence: 5 })];
    expect(subjectStrength(rows)).toEqual({ state: "strong", subject: null, count: 2 });
    expect(weakestSubject(rows)).toBeNull();
  });
  it("distinguishes empty data from strong subjects and recalculates on changes", () => {
    expect(subjectStrength([])).toEqual({ state: "empty", subject: null, count: 0 });
    const rows = [s({ subject: "Math", confidence: 2 }), s({ subject: "Physics", confidence: 4 })];
    expect(subjectStrength(rows).state).toBe("weak");
    expect(subjectStrength(rows.map((row) => ({ ...row, confidence: 4 }))).state).toBe("strong");
    expect(subjectStrength(rows.slice(1)).state).toBe("strong");
    expect(weakestSubject([])).toBeNull();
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
  it("keeps weekly goals within 1 to 100 hours", () => {
    expect(validGoal(1)).toBe(true);
    expect(validGoal(100)).toBe(true);
    expect(validGoal(0)).toBe(false);
    expect(validGoal(0.5)).toBe(false);
    expect(validGoal(100.1)).toBe(false);
  });
});

describe("goal advice and confidence preparation", () => {
  it("warns for weekly targets at or below 5 hours without blocking them", () => {
    expect(validGoal(5)).toBe(true);
    expect(weeklyGoalWarning(5)).not.toBe("");
    expect(weeklyGoalWarning(1)).not.toBe("");
    expect(weeklyGoalWarning(5.01)).toBe("");
  });
  it("warns below 1 daily hour and recognizes 5 hours as strong", () => {
    expect(dailyGoalAdvice(0.99)).not.toBe("");
    expect(dailyGoalAdvice(1)).toBe("");
    expect(dailyGoalAdvice(5)).not.toBe("");
    expect(dailyGoalAdvice(null)).toBe("");
    expect(validDailyGoal(0)).toBe(false);
    expect(validDailyGoal(0.5)).toBe(true);
    expect(validDailyGoal(16)).toBe(true);
    expect(validDailyGoal(16.1)).toBe(false);
    expect(validDailyGoal(0.49)).toBe(false);
  });
  it("requires confirmation for confidence 5 only below 30 session minutes", () => {
    for (const minutes of [1, 5, 29]) expect(needsConfidenceConfirmation(minutes, 5)).toBe(true);
    for (const minutes of [30, 60, 720]) expect(needsConfidenceConfirmation(minutes, 5)).toBe(false);
    for (const confidence of [1, 2, 3, 4]) expect(needsConfidenceConfirmation(5, confidence)).toBe(false);
  });
  it("accepts short confidence 5 entries and edits regardless of past subject hours", () => {
    for (const rows of [[], [s({ id: "edit", minutes: 60 }), s({ minutes: 120 })]]) {
      expect(validateEntry({ ...base, minutes: "5", confidence: 5 }, today, rows, "edit")).toEqual({});
    }
    expect(restoreSessions(JSON.stringify([s({ minutes: 5, confidence: 5 })]))).toHaveLength(1);
  });
  it("flags 29-minute confidence 5 sessions but not 30-minute ones", () => {
    expect(buildAlerts([s({ minutes: 29, confidence: 5 })], 10, today).some((a) => a.id === "cc-Physics")).toBe(true);
    expect(buildAlerts([s({ minutes: 30, confidence: 5 })], 10, today).some((a) => a.id === "cc-Physics")).toBe(false);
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

describe("final polish protections", () => {
  it("accepts only digit-only whole minutes from 1 to 720", () => {
    for (const minutes of ["1", "720", "045"]) expect(validateEntry({ ...base, minutes }, today, [])).toEqual({});
    for (const minutes of ["", " ", "0", "-1", "+9", "9.89", "9.893i", "e", "+", "-", "1e2", "0x10", "721", " 9", "9 ", "9\n"]) {
      expect(validateEntry({ ...base, minutes }, today, []).minutes).toBe("Please enter a valid whole number of minutes between 1 and 720.");
    }
  });
  it("limits daily totals to 1440 and excludes the saved entry on edit", () => {
    const rows = [s({ id: "a", minutes: 720 }), s({ id: "b", minutes: 720 })];
    expect(validateEntry({ ...base, minutes: "1" }, today, rows).minutes).toBeDefined();
    expect(validateEntry({ ...base, minutes: "720" }, today, rows, "a")).toEqual({});
    expect(validateEntry({ ...base, date: "2026-12-06", minutes: "720" }, today, rows)).toEqual({});
    expect(validateEntry({ ...base, minutes: "720" }, today, [rows[0]].filter((row): row is Session => !!row))).toEqual({});
    expect(validateEntry({ ...base, minutes: "2" }, today, [s({ minutes: 720 }), s({ minutes: 719 })]).minutes).toBeDefined();
  });
  it("normalizes subject casing and whitespace across every insight", () => {
    expect(normalizeSubject("  pHYsics  ")).toBe("Physics");
    expect(normalizeSubject("computer   SCIENCE")).toBe("Computer Science");
    const rows = [s({ subject: "physics", minutes: 15 }), s({ subject: " Physics ", minutes: 45 })];
    expect(minutesBySubject(rows)).toEqual([{ subject: "Physics", minutes: 60 }]);
    expect(subjectStats(rows)).toHaveLength(1);
    expect(restoreSessions(JSON.stringify(rows)).map((row) => row.subject)).toEqual(["Physics", "Physics"]);
    expect(validateEntry({ ...base, subject: "x".repeat(41) }, today).subject).toBeDefined();
    expect(validateEntry({ ...base, subject: "x".repeat(40) }, today)).toEqual({});
  });
  it("rejects blank, invalid and future local dates in add and edit validation", () => {
    for (const date of ["", "2026-02-30", "2026-12-08"]) {
      expect(validateEntry({ ...base, date }, today, []).date).toBeDefined();
      expect(validateEntry({ ...base, date }, today, [s({ id: "edit" })], "edit").date).toBeDefined();
    }
  });
  it("rejects invalid goal characters and enforces both exact ranges", () => {
    for (const text of ["", " ", "+1", "-1", "1e1", "0x10", "1h", "1.", ".5", "1\n", "NaN", "Infinity"]) {
      expect(validGoalText(text)).toBe(false);
      expect(validGoalText(text, true)).toBe(false);
    }
    expect(validGoalText("1")).toBe(true);
    expect(validGoalText("100")).toBe(true);
    expect(validGoalText("100.01")).toBe(false);
    expect(validGoalText("0.99")).toBe(false);
    expect(validGoalText("0.5", true)).toBe(true);
    expect(validGoalText("16", true)).toBe(true);
    expect(validGoalText("16.01", true)).toBe(false);
  });
  it("protects timer text and the loggable maximum while retaining the five-minute minimum", () => {
    expect(validDurationText("5")).toBe(true);
    expect(validDurationText("720")).toBe(true);
    for (const text of ["4", "721", "1e2", "+25", "25.0"]) expect(validDurationText(text)).toBe(false);
  });
  it("counts consecutive distinct study days, including an active streak from yesterday", () => {
    expect(studyStreak([], today)).toBe(0);
    const rows = [s({}), s({}), s({ date: "2026-12-06" }), s({ date: "2026-12-05" })];
    expect(studyStreak(rows, today)).toBe(3);
    expect(studyStreak(rows.filter((row) => row.date !== today), today)).toBe(2);
    expect(studyStreak([s({ date: "2026-12-05" })], today)).toBe(0);
  });
  it("requires a named future exam and safely restores stored countdowns", () => {
    expect(validateExam({ name: "Physics exam", date: "2026-12-08" }, today)).toEqual({});
    expect(validateExam({ name: " ", date: today }, today)).toHaveProperty("name");
    for (const date of ["", today, "2026-12-06", "2026-02-30"]) expect(validateExam({ name: "Exam", date }, today).date).toBeDefined();
    expect(validateExam({ name: "x".repeat(81), date: "2026-12-08" }, today).name).toBeDefined();
    expect(restoreExam('broken')).toBeNull();
    expect(restoreExam('{"name":" Exam ","date":"2026-12-08"}')).toEqual({ name: "Exam", date: "2026-12-08" });
  });
  it("rejects corrupted stored minutes, duplicate ids and impossible daily totals", () => {
    const rows = [s({ id: "a", minutes: 720 }), s({ id: "b", minutes: 720 }), s({ id: "c", minutes: 1 }), s({ id: "bad", minutes: 9.89 }), s({ id: "a", minutes: 20 })];
    expect(restoreSessions(JSON.stringify(rows)).map((row) => row.id)).toEqual(["a", "b"]);
  });
});
