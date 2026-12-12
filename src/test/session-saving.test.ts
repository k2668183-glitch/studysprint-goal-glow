import { describe, expect, it } from "vitest";
import { saveSession, timerEntryValues, restoreSessions, buildAlerts, type Session } from "@/lib/study";

const row: Session = { id: "original", date: "2026-12-11", subject: "Physics", minutes: 20, confidence: 2, notes: " Optics " };
const incoming = (changes: Partial<Session> = {}): Session => ({ ...row, id: "new", minutes: 10, confidence: 4, ...changes });

describe("smart session merging", () => {
  it("adds same-date same-subject same-topic minutes and uses the latest confidence", () => {
    const result = saveSession([row], incoming({ subject: "physics", notes: "OPTICS" }));
    expect(result.merged).toBe(true);
    expect(result.sessions).toEqual([{ ...row, minutes: 30, confidence: 4 }]);
    expect(result.saved.id).toBe("original");
  });
  it("keeps different dates separate", () => {
    expect(saveSession([row], incoming({ date: "2026-12-10" })).sessions).toHaveLength(2);
  });
  it("keeps different subjects separate", () => {
    expect(saveSession([row], incoming({ subject: "Hindi" })).sessions).toHaveLength(2);
  });
  it("keeps different or empty topics separate", () => {
    for (const notes of ["Mechanics", "", "   "]) expect(saveSession([row], incoming({ notes })).sessions).toHaveLength(2);
    expect(saveSession([{ ...row, notes: "" }], incoming({ notes: "" })).sessions).toHaveLength(2);
  });
  it("edits replace rather than adding the previous minutes again", () => {
    expect(saveSession([row], { ...row, minutes: 30 }).sessions).toEqual([{ ...row, minutes: 30 }]);
  });
  it("does not allow merging to bypass the 720-minute session cap", () => {
    const existing = { ...row, minutes: 720 };
    const result = saveSession([existing], incoming({ minutes: 1 }));
    expect(result.error).not.toBeNull();
    expect(result.sessions).toEqual([existing]);
    const allowed = saveSession([{ ...row, minutes: 710 }], incoming());
    expect(allowed.saved.minutes).toBe(720);
    expect(restoreSessions(JSON.stringify(allowed.sessions))).toEqual([{ ...allowed.saved, notes: "Optics" }]);
  });
});

it("locks timer subject and minutes to five minutes of Hindi even if draft values differ", () => {
  expect(timerEntryValues("Physics", "30", { subject: "Hindi", minutes: 5 })).toEqual({ subject: "Hindi", minutes: "5" });
});
it("allows normal manual subject and minutes after discarding the timer", () => {
  expect(timerEntryValues("Physics", "30", null)).toEqual({ subject: "Physics", minutes: "30" });
});
it("keeps weekly, daily and starter alerts when goals are removed", () => {
  expect(buildAlerts([], null, "2026-12-11", null).map((alert) => alert.id)).toEqual(["goal", "daily", "starter"]);
});
