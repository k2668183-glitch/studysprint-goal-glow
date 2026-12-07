import { describe, it, expect } from "vitest";
import { validateEntry, weakestSubject, buildAlerts, type Session } from "@/lib/study";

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
