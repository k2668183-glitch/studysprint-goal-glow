export const MILESTONES_KEY = "studysprint.milestones.v1";

export type GoalMilestoneKind = "daily" | "weekly";

export interface GoalProgressSnapshot {
  date: string;
  dailyMinutes: number;
  weeklyMinutes: number;
  dailyGoal: number | null;
  weeklyGoal: number | null;
}

export interface GoalMilestone {
  id: string;
  kind: GoalMilestoneKind;
}

/** Return only thresholds crossed by this update, never goals already achieved. */
export function crossedGoalMilestones(previous: GoalProgressSnapshot, current: GoalProgressSnapshot): GoalMilestone[] {
  const milestones: GoalMilestone[] = [];
  if (
    previous.dailyGoal !== null && previous.dailyGoal > 0 &&
    current.dailyGoal !== null && current.dailyGoal > 0 &&
    previous.dailyMinutes < previous.dailyGoal * 60 &&
    current.dailyMinutes >= current.dailyGoal * 60
  ) {
    milestones.push({ id: `daily:${current.date}:${current.dailyGoal}`, kind: "daily" });
  }
  if (
    previous.weeklyGoal !== null && current.weeklyGoal !== null && previous.weeklyGoal > 0 && current.weeklyGoal > 0 &&
    previous.weeklyMinutes < previous.weeklyGoal * 60 &&
    current.weeklyMinutes >= current.weeklyGoal * 60
  ) {
    milestones.push({ id: `weekly:${current.date}:${current.weeklyGoal}`, kind: "weekly" });
  }
  return milestones;
}

export function restoreMilestoneIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((item): item is string => typeof item === "string" && /^(daily|weekly):\d{4}-\d{2}-\d{2}:\d+(\.\d+)?$/.test(item)))].slice(-400);
  } catch {
    return [];
  }
}
