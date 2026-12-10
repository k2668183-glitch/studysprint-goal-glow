import { describe, expect, it } from "vitest";
import { crossedGoalMilestones, restoreMilestoneIds, type GoalProgressSnapshot } from "@/lib/milestones";

const base: GoalProgressSnapshot = {
  date: "2026-12-10",
  dailyMinutes: 0,
  weeklyMinutes: 0,
  dailyGoal: 1,
  weeklyGoal: 10,
};

describe("goal milestone crossings", () => {
  it("celebrates the daily goal only when today's progress crosses 100%", () => {
    expect(crossedGoalMilestones({ ...base, dailyMinutes: 59 }, { ...base, dailyMinutes: 60 })).toEqual([{ id: "daily:2026-12-10:1", kind: "daily" }]);
    expect(crossedGoalMilestones({ ...base, dailyMinutes: 60 }, { ...base, dailyMinutes: 75 })).toEqual([]);
  });

  it("celebrates the weekly goal only when the last-seven-day total crosses 100%", () => {
    expect(crossedGoalMilestones({ ...base, dailyGoal: null, weeklyMinutes: 599 }, { ...base, dailyGoal: null, weeklyMinutes: 600 })).toEqual([{ id: "weekly:2026-12-10:10", kind: "weekly" }]);
    expect(crossedGoalMilestones({ ...base, dailyGoal: null, weeklyMinutes: 600 }, { ...base, dailyGoal: null, weeklyMinutes: 620 })).toEqual([]);
  });

  it("returns both celebrations when one session completes both goals", () => {
    expect(crossedGoalMilestones({ ...base, dailyMinutes: 59, weeklyMinutes: 599 }, { ...base, dailyMinutes: 60, weeklyMinutes: 600 }).map((item) => item.kind)).toEqual(["daily", "weekly"]);
  });

  it("does not celebrate setting a new daily goal after the minutes already exist", () => {
    expect(crossedGoalMilestones({ ...base, dailyGoal: null, dailyMinutes: 90 }, { ...base, dailyMinutes: 90 })).toEqual([]);
  });

  it("restores only valid persisted milestone IDs and rejects corrupt storage", () => {
    expect(restoreMilestoneIds('["daily:2026-12-10:1","weekly:2026-12-10:10","bad",42]')).toEqual(["daily:2026-12-10:1", "weekly:2026-12-10:10"]);
    expect(restoreMilestoneIds("not-json")).toEqual([]);
  });
});
