import { z } from "zod";

export interface Session {
  id: string;
  date: string; // YYYY-MM-DD local
  subject: string;
  minutes: number;
  confidence: number; // 1-5
  notes: string;
}

export const SUBJECTS = ["Physics", "Chemistry", "Mathematics", "Computer Science", "Bengali", "English"];

export const MINUTES_ERROR = "Please enter a valid whole number of minutes between 1 and 720.";
const minuteSchema = z.string().regex(/^[0-9]+$/).refine((s) => Number(s) >= 1 && Number(s) <= 720);
const goalSchema = z.string().regex(/^[0-9]+(?:\.[0-9]+)?$/);
const subjectSchema = z.string().trim().min(1).max(40);
const notesSchema = z.string().max(300);

export function normalizeSubject(subject: string): string {
  return subject.trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());
}

export function validGoalText(text: string, daily = false): boolean {
  return goalSchema.safeParse(text).success && (daily ? validDailyGoal(Number(text)) : validGoal(Number(text)));
}

export function validDurationText(text: string): boolean {
  return minuteSchema.safeParse(text).success && validDuration(Number(text));
}

export interface Exam { name: string; date: string }
export function validateExam(exam: Exam, today: string): Partial<Record<keyof Exam, string>> {
  const errors: Partial<Record<keyof Exam, string>> = {};
  if (!z.string().trim().min(1).max(80).safeParse(exam.name).success) errors.name = "Enter an exam name between 1 and 80 characters.";
  if (!parseISO(exam.date) || exam.date <= today) errors.date = "Choose a valid exam date after today.";
  return errors;
}

export function restoreExam(raw: string | null): Exam | null {
  try {
    const result = z.object({ name: z.string().trim().min(1).max(80), date: z.string().refine((date) => !!parseISO(date)) }).safeParse(JSON.parse(raw ?? "null"));
    return result.success ? result.data : null;
  } catch { return null; }
}

export function studyStreak(sessions: Session[], today: string): number {
  const dates = new Set(sessions.filter((s) => s.minutes > 0 && s.date <= today).map((s) => s.date));
  let date = dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (dates.has(date)) { streak++; date = addDays(date, -1); }
  return streak;
}

export function restoreSessions(raw: string | null, includeSamples = true): Session[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const restored = parsed.filter((s): s is Session => typeof s === "object" && s !== null &&
      typeof s.id === "string" && (includeSamples || !s.id.startsWith("sample-")) && typeof s.date === "string" && typeof s.subject === "string" &&
      typeof s.minutes === "number" && typeof s.confidence === "number" && typeof s.notes === "string" &&
      Object.keys(validateEntry({ ...s, minutes: String(s.minutes) }, toISO(new Date()))).length === 0);
    const accepted: Session[] = [];
    for (const session of restored) {
      if (accepted.some((s) => s.id === session.id) || accepted.filter((s) => s.date === session.date).reduce((total, s) => total + s.minutes, 0) + session.minutes > 1440) continue;
      accepted.push({ ...session, subject: normalizeSubject(session.subject), notes: session.notes.trim() });
    }
    return accepted;
  } catch { return []; }
}

export function validDuration(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= 5 && minutes <= 720;
}

export function validGoal(hours: number): boolean {
  return Number.isFinite(hours) && hours >= 1 && hours <= 100;
}

export const WEEKLY_WARNING = "Warning: 5 hours or less per week is too low for meaningful progress. Consider setting a higher weekly target (e.g., 10+ hours).";
export const TIMER_ADVICE = "Minimum 5 minutes required. Less than 5 minutes is too short for deep focus—only quick revision is possible. Set at least 5 to 25 minutes for a productive session.";
export const CONFIDENCE_ADVICE = "Confidence 5 requires solid preparation (at least 30+ mins in this session or 60+ mins total in this subject).";

export function weeklyGoalWarning(hours: number): string {
  return validGoal(hours) && hours <= 5 ? WEEKLY_WARNING : "";
}

export function validDailyGoal(hours: number): boolean {
  return Number.isFinite(hours) && hours >= 0.5 && hours <= 16;
}

export function dailyGoalAdvice(hours: number | null): string {
  if (hours === null || !validDailyGoal(hours)) return "";
  return hours < 1 ? "Warning: Under 1 hour per day is a low daily target. Consider at least 1 hour for steady progress." : hours >= 5 ? "5 hours/day or more is a strong daily target. Take regular breaks." : "";
}

// Include the proposed session once; edits replace the saved session rather than double-counting it.
export function canRateFive(minutes: number, subject: string, sessions: Session[], editingId?: string): boolean {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) return false;
  const previous = sessions.filter((s) => s.id !== editingId && normalizeSubject(s.subject) === normalizeSubject(subject))
    .reduce((total, s) => total + s.minutes, 0);
  return minutes >= 30 || previous + Math.max(0, minutes) >= 60;
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISO(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso) ?? new Date();
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(a: string, b: string): number {
  const da = parseISO(a), db = parseISO(b);
  if (!da || !db) return 0;
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000);
}

export interface EntryInput { date: string; subject: string; minutes: string; confidence: number; notes: string }
export type EntryErrors = Partial<Record<"date" | "subject" | "minutes" | "confidence" | "notes", string>>;

export function validateEntry(input: EntryInput, today: string, sessions?: Session[], editingId?: string): EntryErrors {
  const e: EntryErrors = {};
  if (!input.date) e.date = "Date is required.";
  else if (!parseISO(input.date)) e.date = "That date doesn't exist.";
  else if (input.date > today) e.date = "Date can't be in the future.";
  else if (input.date < "2000-01-01") e.date = "Date is too far in the past.";
  const subj = input.subject.trim();
  if (!subjectSchema.safeParse(input.subject).success) e.subject = !subj ? "Subject can't be blank." : "Keep the subject to 40 characters or fewer.";
  const raw = input.minutes;
  const n = Number(raw);
  if (!minuteSchema.safeParse(raw).success) e.minutes = MINUTES_ERROR;
  else if (sessions && sessions.filter((s) => s.id !== editingId && s.date === input.date).reduce((total, s) => total + s.minutes, 0) + n > 1440)
    e.minutes = "Total study time on this date cannot exceed 1,440 minutes (24 hours).";
  if (!Number.isInteger(input.confidence) || input.confidence < 1 || input.confidence > 5)
    e.confidence = "Pick a confidence from 1 to 5.";
  else if (input.confidence === 5 && sessions && !canRateFive(n, subj, sessions, editingId))
    e.confidence = CONFIDENCE_ADVICE;
  if (!notesSchema.safeParse(input.notes).success) e.notes = "Notes must be 300 characters or fewer.";
  return e;
}

export function inLast7(date: string, today: string): boolean {
  const d = daysBetween(date, today);
  return d >= 0 && d <= 6;
}

export function minutesBySubject(sessions: Session[]): { subject: string; minutes: number }[] {
  const map = new Map<string, number>();
  for (const s of sessions) { const subject = normalizeSubject(s.subject); map.set(subject, (map.get(subject) ?? 0) + s.minutes); }
  return [...map.entries()].map(([subject, minutes]) => ({ subject, minutes })).sort((a, b) => b.minutes - a.minutes);
}

export interface SubjectStat { subject: string; minutes: number; avgConfidence: number; score: number; lastDate: string }

/** Weakness score (lower = weaker): 60% average confidence, 40% share of study time vs the most-studied subject. */
export function subjectStats(sessions: Session[]): SubjectStat[] {
  const groups = new Map<string, Session[]>();
  for (const s of sessions) { const subject = normalizeSubject(s.subject); groups.set(subject, [...(groups.get(subject) ?? []), s]); }
  const raw = [...groups.entries()].map(([subject, list]) => ({
    subject,
    minutes: list.reduce((a, s) => a + s.minutes, 0),
    avgConfidence: list.reduce((a, s) => a + s.confidence, 0) / list.length,
    lastDate: list.reduce((a, s) => (s.date > a ? s.date : a), ""),
  }));
  const maxMin = Math.max(1, ...raw.map((r) => r.minutes));
  return raw.map((r) => ({ ...r, score: 0.6 * (r.avgConfidence / 5) + 0.4 * Math.min(1, r.minutes / maxMin) }));
}

export function weakestSubject(sessions: Session[]): SubjectStat | null {
  const stats = subjectStats(sessions);
  if (!stats.length) return null;
  return stats.reduce((a, b) => (b.score < a.score ? b : a));
}

export interface Alert { id: string; kind: "inactive" | "goal" | "consistency" | "success"; title: string; body: string }

export function buildAlerts(sessions: Session[], goalHours: number | null, today: string, dailyHours: number | null = null): Alert[] {
  const alerts: Alert[] = [];
  const weekMin = sessions.filter((s) => inLast7(s.date, today)).reduce((a, s) => a + s.minutes, 0);
  const remaining = (goalHours ?? 0) * 60 - weekMin;
  if (goalHours !== null && goalHours > 0) {
    if (remaining > 0)
      alerts.push({ id: "goal", kind: "goal", title: `You are ${(remaining / 60).toFixed(1)} hours short of this week's target`, body: `You've done ${(weekMin / 60).toFixed(1)} of ${goalHours} h in the last 7 days.` });
    else alerts.push({ id: "goal", kind: "success", title: "Weekly goal reached 🎉", body: `${(weekMin / 60).toFixed(1)} h in the last 7 days. Great consistency!` });
  }
  if (goalHours === null) alerts.push({ id: "goal", kind: "goal", title: "Set your weekly study target", body: "Add a weekly goal to track your progress over the last 7 days." });
  const dayMin = sessions.filter((s) => s.date === today).reduce((total, s) => total + s.minutes, 0);
  if (dailyHours === null) alerts.push({ id: "daily", kind: "goal", title: "Set today's optional daily target", body: `You've studied ${(dayMin / 60).toFixed(1)} hours today. Add a daily goal to track today's remaining hours.` });
  else {
    const dayRemaining = dailyHours * 60 - dayMin;
    alerts.push({ id: "daily", kind: dayRemaining > 0 ? "goal" : "success", title: dayRemaining > 0 ? `You are ${(dayRemaining / 60).toFixed(1)} hours short of today's target` : "Today's daily goal reached", body: `You've done ${(dayMin / 60).toFixed(1)} of ${dailyHours} h today.` });
  }
  const inactive = subjectStats(sessions).filter((st) => daysBetween(st.lastDate, today) >= 3);
  for (const st of inactive) {
    const gap = daysBetween(st.lastDate, today);
    alerts.push({ id: `in-${st.subject}`, kind: "inactive", title: `${st.subject} needs revision`, body: `You haven't studied ${st.subject} for ${gap} days. Time to revise it!` });
  }
  if (!inactive.length) alerts.push({ id: "starter", kind: "goal", title: sessions.length ? "Keep your subjects fresh" : "Start your first study session", body: sessions.length ? "No logged subjects have been inactive for 3+ days. Keep revising regularly." : "Choose a subject and log a session or start the Focus Timer." });
  const seen = new Set<string>();
  for (const original of sessions) {
    const s = { ...original, subject: normalizeSubject(original.subject) };
    if (s.confidence >= 4 && s.minutes < 20 && !seen.has(s.subject)) {
      seen.add(s.subject);
      alerts.push({ id: `cc-${s.subject}`, kind: "consistency", title: `Double-check ${s.subject}`, body: `Rated ${s.confidence}/5 after only ${s.minutes} min on ${s.date}. Try a quick self-test to confirm.` });
    }
  }
  return alerts;
}

export function sampleSessions(today: string): Session[] {
  const rows: [number, string, number, number, string][] = [
    [0, "Mathematics", 50, 3, "Integration by parts"],
    [0, "Physics", 15, 4, "Quick look at optics"],
    [1, "Chemistry", 40, 3, "Organic reactions"],
    [1, "Computer Science", 60, 4, "Recursion practice"],
    [2, "Mathematics", 45, 4, "Matrices"],
    [3, "English", 30, 4, "Essay outline"],
    [4, "Physics", 55, 3, "Kinematics problems"],
    [5, "Bengali", 25, 2, "Grammar revision"],
    [6, "Computer Science", 35, 4, "SQL joins"],
    [8, "Chemistry", 30, 2, "Periodic trends"],
  ];
  return rows.map(([ago, subject, minutes, confidence, notes], i) => ({ id: `sample-${i}`, date: addDays(today, -ago), subject, minutes, confidence, notes }));
}

/** Additions merge only when a nonempty topic, subject and date match; edits replace their own row. */
export function saveSession(sessions: Session[], entry: Session): { sessions: Session[]; saved: Session; merged: boolean; error: string | null } {
  const existing = sessions.find((session) => session.id === entry.id);
  if (existing) return { sessions: sessions.map((session) => session.id === entry.id ? entry : session), saved: entry, merged: false, error: null };
  const topic = entry.notes.trim().toLowerCase();
  const match = topic ? sessions.find((session) => session.date === entry.date && normalizeSubject(session.subject) === normalizeSubject(entry.subject) && session.notes.trim().toLowerCase() === topic) : undefined;
  if (!match) return { sessions: [...sessions, entry], saved: entry, merged: false, error: null };
  if (match.minutes + entry.minutes > 720) return { sessions, saved: entry, merged: false, error: "This merge would exceed 720 minutes in one session. Use a different topic or edit the existing session." };
  const saved = { ...match, minutes: match.minutes + entry.minutes, confidence: entry.confidence };
  return { sessions: sessions.map((session) => session.id === match.id ? saved : session), saved, merged: true, error: null };
}

export function timerEntryValues(subject: string, minutes: string, prefill: { subject: string; minutes: number } | null) {
  return prefill ? { subject: prefill.subject, minutes: String(prefill.minutes) } : { subject, minutes };
}
