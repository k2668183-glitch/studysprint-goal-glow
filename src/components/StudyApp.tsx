import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SUBJECTS, addDays, buildAlerts, inLast7, sampleSessions, subjectStrength, toISO, validateEntry,
  saveSession, timerEntryValues, restoreSessions, restoreExam, studyStreak, normalizeSubject, validDurationText, validGoalText, weeklyGoalWarning, dailyGoalAdvice, needsConfidenceConfirmation, TIMER_ADVICE, type EntryErrors, type Session, type Exam,
} from "@/lib/study";

import { toast } from "sonner";
import { GoalControls } from "@/components/GoalControls";
import { ConfidenceConfirmation } from "@/components/ConfidenceConfirmation";
import { DeleteConfirmation } from "@/components/DeleteConfirmation";
import { StudyProgress } from "@/components/StudyProgress";
import { ExamCountdown } from "@/components/ExamCountdown";
import { CelebrationModal, type Celebration } from "@/components/CelebrationModal";
import { SubjectBadge } from "@/components/SubjectBadge";
import { Button } from "@/components/ui/button";
import { crossedGoalMilestones, MILESTONES_KEY, restoreMilestoneIds, type GoalProgressSnapshot } from "@/lib/milestones";
import { BookOpen, Clock3, LayoutDashboard, List, Plus, Play, Pause, RotateCcw, Trash2, FlaskConical, Pencil, LockKeyhole, Flame, ChartNoAxesColumn, CircleCheck } from "lucide-react";

const KEY = "studysprint.sessions.v1";
const GOAL_KEY = "studysprint.goal.v1";
const DAILY_KEY = "studysprint.daily-goal.v1";
const EXAM_KEY = "studysprint.exam.v1";
const FRESH_KEY = "studysprint.fresh-start.v1";
const fmtH = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

type View = "dashboard" | "log" | "history" | "progress";

export function StudyApp() {
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [goal, setGoal] = useState<number | null>(10);
  const [dailyGoal, setDailyGoal] = useState<number | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [storageError, setStorageError] = useState("");
  const [today, setToday] = useState(toISO(new Date()));
  const [view, setView] = useState<View>("dashboard");
  const [subject, setSubject] = useState("");
  const [prefillMin, setPrefill] = useState<{ minutes: number; subject: string; version: number } | null>(null);
  const [editing, setEditing] = useState<Session | null>(null);
  const [deletion, setDeletion] = useState<{ description: string; action: () => void } | null>(null);
  const [savedTarget, setSavedTarget] = useState<{ id: string; version: number } | null>(null);
  const [timerVersion, setTimerVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const celebratedRef = useRef<string[]>([]);
  const goalSnapshotRef = useRef<GoalProgressSnapshot | null>(null);
  const closeCelebration = useCallback(() => setCelebrations((items) => items.slice(1)), []);
  useEffect(() => { const timer = setInterval(() => setToday(toISO(new Date())), 1000); return () => clearInterval(timer); }, []);

  useEffect(() => {
    try {
      setSessions(restoreSessions(localStorage.getItem(KEY), localStorage.getItem(FRESH_KEY) === "true"));
      localStorage.setItem(FRESH_KEY, "true");
      const g = localStorage.getItem(GOAL_KEY) ?? "";
      if (g === "null") setGoal(null); else if (validGoalText(g)) setGoal(Number(g));
      const daily = localStorage.getItem(DAILY_KEY) ?? "";
      if (validGoalText(daily, true)) setDailyGoal(Number(daily));
      setExam(restoreExam(localStorage.getItem(EXAM_KEY)));
      celebratedRef.current = restoreMilestoneIds(localStorage.getItem(MILESTONES_KEY));
    } catch { setStorageError("Browser storage is unavailable. Changes may not survive closing this page."); }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(sessions));
      localStorage.setItem(GOAL_KEY, String(goal));
      if (dailyGoal === null) localStorage.removeItem(DAILY_KEY); else localStorage.setItem(DAILY_KEY, String(dailyGoal));
      if (exam === null) localStorage.removeItem(EXAM_KEY); else localStorage.setItem(EXAM_KEY, JSON.stringify(exam));
      setStorageError("");
    } catch { setStorageError("Your changes could not be saved in this browser. Free some storage or allow browser storage and try again."); }
  }, [sessions, goal, dailyGoal, exam, ready]);
  useEffect(() => {
    if (!ready) return;
    const current: GoalProgressSnapshot = {
      date: today,
      dailyMinutes: sessions.filter((session) => session.date === today).reduce((total, session) => total + session.minutes, 0),
      weeklyMinutes: sessions.filter((session) => inLast7(session.date, today)).reduce((total, session) => total + session.minutes, 0),
      dailyGoal,
      weeklyGoal: goal,
    };
    const previous = goalSnapshotRef.current;
    goalSnapshotRef.current = current;
    if (!previous) return;
    const fresh = crossedGoalMilestones(previous, current).filter((milestone) => !celebratedRef.current.includes(milestone.id));
    if (!fresh.length) return;
    celebratedRef.current = [...celebratedRef.current, ...fresh.map((milestone) => milestone.id)].slice(-400);
    try { localStorage.setItem(MILESTONES_KEY, JSON.stringify(celebratedRef.current)); }
    catch { setStorageError("This celebration could not be remembered. Your study data is still safe."); }
    setCelebrations((items) => [...items, ...fresh.map((milestone) => milestone.kind === "daily" ? {
      id: milestone.id,
      eyebrow: "Daily goal achieved",
      title: "Congratulations!",
      body: "You crushed your Daily Study Goal! Keep the momentum going.",
    } : {
      id: milestone.id,
      eyebrow: "Weekly goal achieved",
      title: "Congratulations!",
      body: "You crushed your Weekly Study Goal! Your consistency is paying off.",
    })]);
  }, [sessions, goal, dailyGoal, today, ready]);

  const sorted = useMemo(() => [...sessions].sort((a, b) => (b.date === a.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date))), [sessions]);
  const alerts = useMemo(() => buildAlerts(sorted, goal, today, dailyGoal), [sorted, goal, today, dailyGoal]);
  const subjects = useMemo(() => [...new Set([...SUBJECTS, ...sessions.map((s) => s.subject)])], [sessions]);
  const openLog = () => { setView("log"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const handoff = (minutes: number, chosen: string) => {
    setEditing(null); setSubject(chosen); setPrefill({ minutes, subject: chosen, version: Date.now() });
    setNotice(`${minutes} minutes of ${chosen} ready to save. Choose your confidence below.`);
    setView("log");
    setTimeout(() => document.getElementById("entry-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const save = (entry: Session): string | null => {
    const result = saveSession(sessions, entry);
    if (result.error) return result.error;
    setSessions(result.sessions);
    setEditing(null); setPrefill(null); setNotice("");
    setSavedTarget({ id: result.saved.id, version: Date.now() });
    setView("history");
    toast.success(result.merged ? `Merged with ${entry.date === today ? "today's" : "your"} ${result.saved.subject} session!` : "Session saved!", { duration: 2500 });
    return null;
  };
  const requestDelete = (description: string, action: () => void) => setDeletion({ description, action });
  if (!ready) return <div className="min-h-screen bg-background" />;
  return (
    <div className="min-h-screen overflow-x-hidden pb-24 text-foreground sm:pb-0">
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:flex sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="logo-mark grid h-11 w-11 shrink-0 place-items-center rounded-xl text-primary-foreground"><BookOpen size={22} /></div>
            <div className="min-w-0"><h1 className="truncate font-display text-xl font-bold tracking-normal">StudySprint</h1><p className="text-xs text-muted-foreground">Small sprints. Real progress.</p></div>
          </div>
          <span className="shrink-0 rounded-full border border-border bg-card/60 px-3 py-1.5 text-xs text-muted-foreground">{new Date().toLocaleDateString("en", { day: "numeric", month: "short" })}</span>
        </div>
        <div role="tablist" aria-label="Study planner" className="mx-auto hidden max-w-5xl grid-cols-4 gap-2 px-4 pb-3 sm:grid">
          {([{ id: "dashboard", label: "Dashboard", Icon: LayoutDashboard }, { id: "log", label: "Log & Timer", Icon: Clock3 }, { id: "history", label: "History", Icon: List }, { id: "progress", label: "Progress", Icon: ChartNoAxesColumn }] as const).map(({id, label, Icon}) => (
            <Button key={id} id={`tab-${id}`} role="tab" aria-selected={view === id} aria-controls={`panel-${id}`} variant={view === id ? "secondary" : "ghost"} className={`h-11 min-w-0 gap-1.5 rounded-xl px-1 text-xs sm:text-sm ${view === id ? "nav-active text-primary" : "text-muted-foreground"}`} onClick={() => { setView(id); setNotice(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon />{label}</Button>
          ))}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5 sm:py-8">
        {storageError && <p role="alert" className="mb-4 text-sm text-destructive">{storageError}</p>}
        <section hidden={view !== "dashboard"} role="tabpanel" id="panel-dashboard" aria-labelledby="tab-dashboard" className="space-y-5">
          <section aria-labelledby="smart-alerts-title" className="glass-card p-4 sm:p-5" data-accent="amber"><h2 id="smart-alerts-title" className="mb-3 font-display text-xl font-semibold">Smart Alerts</h2><Alerts alerts={alerts} /></section>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold">Your study overview</h2><p className="mt-1 text-sm text-muted-foreground">Build momentum, one session at a time.</p></div><div className="inline-flex items-center gap-2 rounded-full border border-orange/20 bg-orange/10 px-3 py-2 text-sm font-medium text-orange"><Flame className="h-4 w-4 shrink-0" /><span>Study streak · {studyStreak(sessions, today)} {studyStreak(sessions, today) === 1 ? "day" : "days"}</span></div></div>
          {!sessions.length && <div className="glass-card p-6 text-center" data-accent="emerald">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><BookOpen className="h-7 w-7" /></div>
            <h3 className="font-display text-xl font-semibold">A fresh start.</h3><p className="mt-2 text-sm text-muted-foreground">No sessions yet. Your first one starts here.</p>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:mx-auto sm:max-w-sm">
              <Button className="h-11" onClick={openLog}><Plus />Log a session</Button>
              <Button className="h-11" variant="outline" onClick={() => { openLog(); setTimeout(() => document.getElementById("focus-timer")?.scrollIntoView({ behavior: "smooth" }), 50); }}><Play />Focus Timer</Button>
            </div>
          </div>}
          <Dashboard sessions={sorted} goal={goal} setGoal={setGoal} dailyGoal={dailyGoal} setDailyGoal={setDailyGoal} today={today} exam={exam} setExam={setExam} requestDelete={requestDelete} />
          {sessions.length > 0 && <div className="space-y-3"><h3 className="font-display text-sm font-semibold text-muted-foreground">Your subjects</h3><div className="flex flex-wrap gap-2">{[...new Set(sessions.map((session) => session.subject))].map((name) => <SubjectBadge key={name} subject={name} />)}</div></div>}
        </section>
        <section hidden={view !== "progress"} role="tabpanel" id="panel-progress" aria-labelledby="tab-progress"><StudyProgress sessions={sorted} today={today} /></section>
        <section hidden={view !== "log"} role="tabpanel" id="panel-log" aria-labelledby="tab-log" className="space-y-5">
          <div><h2 className="font-display text-2xl font-semibold">Time to focus</h2><p className="mt-1 text-sm text-muted-foreground">Choose a subject, then make the time yours.</p></div>
          <div className="glass-card p-4 sm:p-5" data-accent="cyan">
            <label htmlFor="study-subject" className="lbl">Subject</label>
            <input id="study-subject" list="subject-list" maxLength={40} disabled={!!prefillMin && !editing} readOnly={!!prefillMin && !editing} onBlur={() => { if (!prefillMin) setSubject(normalizeSubject(subject)); }} placeholder="Choose or type a subject" className="field w-full sm:max-w-md" value={prefillMin?.subject ?? subject} onChange={(e) => { if (!prefillMin) setSubject(e.target.value); }} />
            <datalist id="subject-list">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{SUBJECTS.map((s) => <Button key={s} variant={subject === s ? "secondary" : "outline"} aria-pressed={subject === s} disabled={!!prefillMin} onClick={() => setSubject(s)} className={`h-11 rounded-xl px-2 text-xs ${subject === s ? "nav-active border border-primary text-primary" : "text-muted-foreground"}`}>{s}</Button>)}</div>
            {prefillMin && <><p className="mt-3 flex items-center gap-2 text-xs text-primary"><LockKeyhole className="h-4 w-4" />Locked from Focus Timer ({prefillMin.minutes} min)</p><Button variant="ghost" className="mt-2 h-auto min-h-11 w-full whitespace-normal text-xs" onClick={() => { setPrefill(null); setNotice(""); }}>Discard timer &amp; log manually</Button></>}
          </div>
          {notice && <p role="status" className="rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-primary">{notice}</p>}
          <div className="grid items-start gap-6 md:grid-cols-2">
            <FocusTimer key={timerVersion} subject={subject} onLog={handoff} onComplete={(minutes, chosen) => setCelebrations((items) => [...items, { id: `focus:${Date.now()}`, eyebrow: `${minutes} minutes of ${chosen}`, title: "Focus Session Complete!", body: "Great discipline! Your focused time is ready to log." }])} />
            <EntryForm key={`${timerVersion}-${editing?.id ?? `new-${prefillMin?.version ?? 0}`}`} today={today} sessions={sessions} subject={subject} editing={editing} prefill={editing ? null : prefillMin} onDiscardTimer={() => { setPrefill(null); setNotice(""); }} onSave={save} onCancel={() => { setEditing(null); setPrefill(null); }} />
          </div>
        </section>
        <section hidden={view !== "history"} role="tabpanel" id="panel-history" aria-labelledby="tab-history" className="space-y-5">
          <div><h2 className="font-display text-2xl font-semibold">Your sessions</h2><p className="mt-1 text-sm text-muted-foreground">Every session counts.</p></div>
          <History key={timerVersion} sessions={sorted} subjects={subjects} onEdit={(s) => { setEditing(s); setSubject(s.subject); setPrefill(null); openLog(); }} savedTarget={savedTarget} onDelete={(id) => requestDelete("This study session will be removed.", () => setSessions((p) => p.filter((s) => s.id !== id)))} />
          {!sessions.length && <Button onClick={openLog}><Plus />Log your first session</Button>}
        </section>
        <div className="mt-8 border-t border-border pt-4">
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => { setSessions((prev) => { const next = [...prev]; for (const sample of sampleSessions(today)) { if (!next.some((p) => p.id === sample.id) && !Object.keys(validateEntry({ ...sample, minutes: String(sample.minutes) }, today, next)).length) next.push(sample); } return next; }); setNotice("Sample data loaded."); }}><FlaskConical />Load Sample Data</Button>
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => requestDelete("All sessions, goals, your exam, and celebration history will be removed.", () => { setSessions([]); setGoal(null); setDailyGoal(null); setExam(null); setEditing(null); setPrefill(null); setSubject(""); setTimerVersion((v) => v + 1); setSavedTarget(null); setView("dashboard"); setNotice(""); setCelebrations([]); celebratedRef.current = []; goalSnapshotRef.current = null; try { localStorage.removeItem(MILESTONES_KEY); } catch { setStorageError("Celebration history could not be cleared in this browser."); } })}><Trash2 />Clear All Data</Button>
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">Your data stays in this browser.</p>
        </div>
      </main>
      <nav aria-label="Mobile study planner" className="mobile-study-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-background/85 px-2 pt-2 backdrop-blur-xl sm:hidden">
        {([{ id: "dashboard", label: "Dashboard", Icon: LayoutDashboard }, { id: "log", label: "Log & Timer", Icon: Clock3 }, { id: "history", label: "History", Icon: List }, { id: "progress", label: "Progress", Icon: ChartNoAxesColumn }] as const).map(({ id, label, Icon }) => <Button key={id} aria-current={view === id ? "page" : undefined} aria-controls={`panel-${id}`} variant="ghost" className={`h-14 min-w-0 flex-col gap-1 rounded-xl px-1 text-xs ${view === id ? "nav-active bg-secondary text-primary" : "text-muted-foreground"}`} onClick={() => { setView(id); setNotice(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon className="h-5 w-5 shrink-0" />{label}</Button>)}
      </nav>
      <DeleteConfirmation description={deletion?.description ?? null} onCancel={() => setDeletion(null)} onDelete={() => { deletion?.action(); setDeletion(null); }} />
      <CelebrationModal celebration={celebrations[0] ?? null} onClose={closeCelebration} />
    </div>
  );
}

function Card({ title, children, right, id, accent = "cyan" }: { title: string; children: React.ReactNode; right?: React.ReactNode; id?: string; accent?: "cyan" | "emerald" | "amber" | "destructive" }) {
  return (
    <section id={id} className="glass-card min-w-0 p-4 sm:p-5" data-accent={accent}>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Alerts({ alerts }: { alerts: ReturnType<typeof buildAlerts> }) {
  if (!alerts.length) return null;
  const style = { inactive: "border-orange/40 bg-orange/10 text-orange", goal: "border-teal/40 bg-teal/10 text-teal", consistency: "border-orange/40 bg-orange/10 text-orange", success: "border-teal/40 bg-teal/15 text-teal" };
  const icon = { inactive: "⏰", goal: "🎯", consistency: "⚠️", success: "✅" };
  return (
    <div className="space-y-2" aria-live="polite">
      {alerts.map((a) => (
        <div key={a.id} role="status" className={`flex gap-3 rounded-lg border px-4 py-3 ${style[a.kind]}`}>
          <span className="shrink-0">{icon[a.kind]}</span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{a.title}</p>
            <p className="text-xs text-foreground/75">{a.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function goalEncouragement(pct: number, hasTarget = true) {
  if (!hasTarget) return "Set a target to make today feel achievable.";
  if (pct >= 100) return "Goal achieved — brilliant work!";
  if (pct >= 75) return "So close — one more sprint can do it.";
  if (pct >= 50) return "Great momentum — you are past halfway.";
  if (pct >= 25) return "Strong start. Keep building steadily.";
  if (pct > 0) return "Every focused minute moves you forward.";
  return "A small focused session is a great start.";
}

function Dashboard({ sessions, goal, setGoal, dailyGoal, setDailyGoal, today, exam, setExam, requestDelete }: { sessions: Session[]; goal: number | null; setGoal: (n: number | null) => void; dailyGoal: number | null; setDailyGoal: (n: number | null) => void; today: string; exam: Exam | null; setExam: (exam: Exam | null) => void; requestDelete: (description: string, action: () => void) => void }) {
  const week = sessions.filter((s) => inLast7(s.date, today));
  const weekMin = week.reduce((a, s) => a + s.minutes, 0);
  const pct = goal !== null && goal > 0 ? Math.min(100, (weekMin / (goal * 60)) * 100) : 0;
  const strength = subjectStrength(sessions);
  const weak = strength.subject;
  const dayMin = sessions.filter((s) => s.date === today).reduce((total, s) => total + s.minutes, 0);
  const dailyPct = dailyGoal === null ? 0 : Math.min(100, dayMin / (dailyGoal * 60) * 100);

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card title="Weekly goal" accent="cyan" right={<span className="goal-percent">{Math.round(pct)}%</span>}>
        <p className="mb-2 text-xs text-muted-foreground">Last 7 days</p>
        <p className="font-display text-4xl font-bold">{(weekMin / 60).toFixed(1)}<span className="text-lg text-muted-foreground">{goal === null ? " h studied" : ` / ${goal} h`}</span></p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Weekly goal progress">
          <div className="goal-progress h-full rounded-full bg-linear-to-r from-cyan via-emerald to-amber" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{goalEncouragement(pct, goal !== null)}</p>
        <GoalControls value={goal} onChange={setGoal} onRemove={() => requestDelete("Your weekly goal will be removed.", () => setGoal(null))} />
        {goal !== null && weeklyGoalWarning(goal) && <p role="status" className="mt-3 text-sm text-orange">{weeklyGoalWarning(goal)}</p>}
      </Card>

      <Card title="Daily goal" accent="emerald" right={<span className="goal-percent">{Math.round(dailyPct)}%</span>}>
        <p className="mb-2 text-xs text-muted-foreground">Today · optional target</p>
        <p className="font-display text-4xl font-bold">{(dayMin / 60).toFixed(1)}<span className="text-lg text-muted-foreground">{dailyGoal === null ? " h today" : ` / ${dailyGoal} h`}</span></p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={Math.round(dailyPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Daily goal progress"><div className="goal-progress h-full rounded-full bg-linear-to-r from-emerald to-cyan" style={{ width: `${dailyPct}%` }} /></div>
        <p className="mt-2 text-xs text-muted-foreground">{goalEncouragement(dailyPct, dailyGoal !== null)}</p>
        <GoalControls value={dailyGoal} daily onChange={setDailyGoal} onRemove={() => requestDelete("Your daily goal will be removed.", () => setDailyGoal(null))} />
        {dailyGoalAdvice(dailyGoal) && <p role="status" className="mt-3 text-sm text-orange">{dailyGoalAdvice(dailyGoal)}</p>}
      </Card>
      <ExamCountdown exam={exam} today={today} onChange={setExam} />
      <Card title={strength.state === "weak" ? "Weakest Subject" : strength.state === "revision" ? "Needs Revision" : "Subject Strength"} accent={strength.state === "weak" ? "destructive" : strength.state === "revision" ? "amber" : "emerald"}>
        {weak ? (
          <>
            <p className={`mb-3 w-fit rounded-full border px-3 py-1 text-xs font-semibold ${strength.state === "weak" ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-amber/30 bg-amber/10 text-amber"}`}>{strength.state === "weak" ? "Weak — Do better!" : "Average — Make a revision"}</p>
            <SubjectBadge subject={weak.subject} className="px-3 py-1.5 text-sm" />
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="border-l border-border pl-3"><p className="text-xs text-muted-foreground">Avg confidence</p><p className="font-semibold">{weak.avgConfidence.toFixed(1)} / 5</p></div>
              <div className="border-l border-border pl-3"><p className="text-xs text-muted-foreground">Total time</p><p className="font-semibold">{fmtH(weak.minutes)}</p></div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Based on average confidence, with time as a tie-breaker, across {strength.count} {strength.count === 1 ? "subject" : "subjects"}.</p>
          </>
        ) : strength.state === "strong" ? <p className="flex items-start gap-2 text-sm"><CircleCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald" /><span>No weak subjects right now — You're doing great!</span></p> : <p className="text-sm text-muted-foreground">Log study sessions to check subject strength</p>}
      </Card>


    </div>
  );
}

function EntryForm({ today, sessions, subject, editing, prefill, onDiscardTimer, onSave, onCancel }: { today: string; sessions: Session[]; subject: string; editing: Session | null; prefill: { minutes: number; subject: string } | null; onDiscardTimer: () => void; onSave: (s: Session) => string | null; onCancel: () => void }) {
  const [date, setDate] = useState(editing?.date ?? today);
  const [minutes, setMinutes] = useState(editing ? String(editing.minutes) : prefill ? String(prefill.minutes) : "");
  const [confidence, setConfidence] = useState(editing?.confidence ?? 0);
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errors, setErrors] = useState<EntryErrors>({});
  const [pending, setPending] = useState<Session | null>(null);
  const timerPrefill = editing ? null : prefill;
  const locked = timerPrefill !== null;
  const values = timerEntryValues(subject, minutes, timerPrefill);

  const persist = (entry: Session) => {
    // Revalidate the captured submission; confirmation never bypasses normal limits.
    const errs = validateEntry({ ...entry, minutes: String(entry.minutes) }, today, sessions, editing?.id);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const saveError = onSave(entry);
    if (saveError) { setErrors({ minutes: saveError }); return; }
    if (!editing) { setMinutes(""); setConfidence(0); setNotes(""); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateEntry({ date, subject: values.subject, minutes: values.minutes, confidence, notes }, today, sessions, editing?.id);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const entry = { id: editing?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date, subject: normalizeSubject(values.subject), minutes: Number(values.minutes), confidence, notes: notes.trim() };
    if (needsConfidenceConfirmation(entry.minutes, entry.confidence)) { setPending(entry); return; }
    persist(entry);
  };
  const err = (k: keyof EntryErrors) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <Card id="entry-form" title={editing ? "Edit session" : "Log a session"} right={editing && <Button variant="ghost" onClick={onCancel} className="text-xs text-muted-foreground hover:text-foreground">Cancel</Button>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="f-date" className="lbl">Date</label>
          <input id="f-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className="field min-w-0 w-full" aria-invalid={!!errors.date} />
          {err("date")}
        </div>
        <div className="min-w-0"><p className="lbl">Subject</p>{subject.trim() ? <SubjectBadge subject={normalizeSubject(subject)} /> : <p className="text-sm text-muted-foreground">No subject selected</p>}{err("subject")}</div>
        <div>
          <label htmlFor="f-min" className="lbl">Minutes studied</label>
          <input id="f-min" type="text" inputMode="numeric" maxLength={16} value={values.minutes} disabled={locked} readOnly={locked} onChange={(e) => { if (locked) return; const next = e.target.value; setMinutes(next); const minutesError = validateEntry({ date, subject: values.subject, minutes: next, confidence, notes }, today, sessions, editing?.id).minutes; setErrors((previous) => { const { minutes: old, ...rest } = previous; return minutesError ? { ...rest, minutes: minutesError } : rest; }); }} placeholder="e.g. 45" className="field w-full" aria-invalid={!!errors.minutes} />
          {timerPrefill && <><p className="mt-2 flex items-center gap-2 text-xs text-primary"><LockKeyhole className="h-4 w-4" />Locked from Focus Timer ({timerPrefill.minutes} min)</p><Button type="button" variant="ghost" className="mt-2 h-auto min-h-11 w-full whitespace-normal text-xs" onClick={onDiscardTimer}>Discard timer &amp; log manually</Button></>}
          {err("minutes")}
        </div>
        <div>
          <span className="lbl" id="conf-lbl">Confidence</span>
          <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-labelledby="conf-lbl">
            {[1, 2, 3, 4, 5].map((n) => (
              <Button variant="ghost" type="button" key={n} role="radio" aria-checked={confidence === n} onClick={() => setConfidence(n)} className={`rounded-lg border py-2 text-sm font-semibold transition ${confidence === n ? "border-orange bg-orange text-background" : "border-border bg-secondary text-muted-foreground hover:border-orange/50"}`}>{n}</Button>
            ))}
          </div>
          {err("confidence")}
        </div>
        <div>
          <label htmlFor="f-notes" className="lbl">Topic / Notes <span className="text-muted-foreground">(optional)</span></label>
          <textarea id="f-notes" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} className="field w-full resize-none" />
          {err("notes")}
        </div>
        <Button variant="ghost" type="submit" className="btn-primary h-11 w-full py-2.5">{editing ? "Save changes" : "Add session"}</Button>
      </form>
      <ConfidenceConfirmation minutes={pending?.minutes ?? null} onClose={() => setPending(null)} onLower={() => { setPending(null); setConfidence(4); }} onConfirm={() => { const entry = pending; setPending(null); if (entry) persist(entry); }} />
    </Card>
  );
}

function History({ sessions, subjects, onEdit, onDelete, savedTarget }: { sessions: Session[]; subjects: string[]; onEdit: (s: Session) => void; onDelete: (id: string) => void; savedTarget: { id: string; version: number } | null }) {
  const [q, setQ] = useState("");
  const [sub, setSub] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [highlight, setHighlight] = useState<string | null>(null);
  useEffect(() => {
    if (!savedTarget) return;
    setQ(""); setSub("all"); setFrom(""); setTo(""); setHighlight(savedTarget.id);
    const scroll = setTimeout(() => document.getElementById(`session-${savedTarget.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    const clear = setTimeout(() => setHighlight(null), 2000);
    return () => { clearTimeout(scroll); clearTimeout(clear); };
  }, [savedTarget]);
  const list = sessions.filter((s) => {
    const t = q.trim().toLowerCase();
    if (t && !s.subject.toLowerCase().includes(t) && !s.notes.toLowerCase().includes(t)) return false;
    if (sub !== "all" && s.subject !== sub) return false;
    if (from && s.date < from) return false;
    if (to && s.date > to) return false;
    return true;
  });
  const filtered = q || sub !== "all" || from || to;

  return (
    <Card title="History" right={<span className="text-xs text-muted-foreground">{list.length} of {sessions.length}</span>}>
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        <input aria-label="Search subject or notes" maxLength={300} placeholder="Search subject or notes…" value={q} onChange={(e) => setQ(e.target.value)} className="field sm:col-span-2" />
        <select aria-label="Filter by subject" value={sub} onChange={(e) => setSub(e.target.value)} className="field sm:col-span-2">
          <option value="all">All subjects</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label className="text-xs text-muted-foreground">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field mt-1 w-full" /></label>
        <label className="text-xs text-muted-foreground">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field mt-1 w-full" /></label>
        {from && to && from > to && <p className="text-xs text-destructive sm:col-span-2">Start date is after end date.</p>}
        {filtered && <Button variant="ghost" onClick={() => { setQ(""); setSub("all"); setFrom(""); setTo(""); }} className="justify-self-start text-xs text-teal sm:col-span-2">Clear filters</Button>}
      </div>
      {list.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No sessions match.</p> : (
        <ul className="space-y-2">
          {list.map((s) => (
            <li id={`session-${s.id}`} key={s.id} data-highlighted={highlight === s.id} className="saved-session grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-background/30 p-3 transition-colors hover:border-primary/30">
              <div className="min-w-0">
                <div className="mb-1 flex min-w-0 flex-wrap items-center gap-2">
                  <SubjectBadge subject={s.subject} />
                  <span className="shrink-0 rounded bg-orange/15 px-1.5 text-xs text-orange">★{s.confidence}</span>
                </div>
                <p className="text-xs text-muted-foreground">{new Date(s.date + "T00:00").toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })} · <span className="text-teal">{fmtH(s.minutes)}</span></p>
                {s.notes && <p className="mt-0.5 truncate text-xs text-muted-foreground">{s.notes}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" aria-label={`Edit ${s.subject} session`} onClick={() => onEdit(s)} title="Edit session" className="h-11 w-11 p-0 text-muted-foreground hover:text-primary"><Pencil /></Button>
                <Button variant="ghost" aria-label={`Delete ${s.subject} session`} onClick={() => onDelete(s.id)} title="Delete session" className="h-11 w-11 p-0 text-muted-foreground hover:text-destructive"><Trash2 /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function FocusTimer({ subject, onLog, onComplete }: { subject: string; onLog: (min: number, subject: string) => void; onComplete: (min: number, subject: string) => void }) {
  const [duration, setDuration] = useState("25");
  const [length, setLength] = useState(25);
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [activeSubject, setActiveSubject] = useState("");
  const [completed, setCompleted] = useState(false);
  const endRef = useRef(0);
  const logRef = useRef(onLog);
  logRef.current = onLog;
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const finishedRef = useRef(false);
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
      setLeft(rem);
      if (rem === 0 && !finishedRef.current) { finishedRef.current = true; setRunning(false); setCompleted(true); logRef.current(length, activeSubject); completeRef.current(length, activeSubject); }
    };
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [running, length, activeSubject]);
  const reset = () => { finishedRef.current = false; setRunning(false); setLeft(length * 60); setActiveSubject(""); setCompleted(false); };
  const configure = (text: string) => {
    finishedRef.current = false;
    setDuration(text);
    if (validDurationText(text)) { setLength(Number(text)); setLeft(Number(text) * 60); setActiveSubject(""); setCompleted(false); }
  };
  const start = () => {
    if (!validDurationText(duration) || (!activeSubject && (!subject.trim() || subject.trim().length > 40)) || left <= 0) return;
    if (!activeSubject) setActiveSubject(normalizeSubject(subject));
    endRef.current = Date.now() + left * 1000;
    setRunning(true);
  };
  const elapsedMin = Math.floor((length * 60 - left) / 60);
  const locked = running || left < length * 60;
  const R = 52, C = 2 * Math.PI * R;
  return (
    <Card id="focus-timer" title="Focus timer" right={<Clock3 className="h-4 w-4 text-primary" />}>
      <div className="mb-4">{activeSubject || subject.trim() ? <SubjectBadge subject={activeSubject || normalizeSubject(subject)} /> : <p className="text-sm text-muted-foreground">Choose a subject above</p>}</div>
      <div className="mb-3 grid grid-cols-4 gap-1.5" aria-label="Timer duration">
        {[15, 25, 45].map((m) => <Button key={m} size="sm" variant={duration === String(m) ? "secondary" : "ghost"} disabled={locked} aria-pressed={duration === String(m)} onClick={() => configure(String(m))}>{m}m</Button>)}
        <Button size="sm" variant={!["15", "25", "45"].includes(duration) ? "secondary" : "ghost"} disabled={locked} onClick={() => { configure(""); setTimeout(() => document.getElementById("custom-minutes")?.focus(), 0); }}>Custom</Button>
      </div>
      {!["15", "25", "45"].includes(duration) && <div className="mb-4"><label htmlFor="custom-minutes" className="lbl">Duration (minutes)</label><input id="custom-minutes" type="text" inputMode="numeric" maxLength={16} className="field w-full" value={duration} disabled={locked} onChange={(e) => configure(e.target.value)} />{!validDurationText(duration) && <p className="mt-1 text-xs text-destructive">{Number(duration) < 5 ? TIMER_ADVICE : "Enter 5–720 whole minutes."}</p>}</div>}
      <div className="flex flex-col items-center">
        <div className="relative h-44 w-44">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true"><circle cx="60" cy="60" r={R} fill="none" stroke="var(--secondary)" strokeWidth="5" /><circle cx="60" cy="60" r={R} fill="none" stroke="var(--teal)" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (left / (length * 60))} /></svg>
          <div role="timer" aria-label="Time remaining" className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-4xl font-semibold tabular-nums">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</span><span className="mt-1 text-xs text-muted-foreground">{completed ? "Complete" : running ? "Focusing" : left < length * 60 ? "Paused" : "Ready when you are"}</span></div>
        </div>
        <div className={`mt-4 grid w-full gap-2 ${completed ? "grid-cols-1" : "grid-cols-2"}`}>
          {!completed && <Button className="h-11" onClick={() => running ? setRunning(false) : start()} disabled={left === 0 || !validDurationText(duration) || (!activeSubject && (!subject.trim() || subject.trim().length > 40))}>{running ? <Pause /> : <Play />}{running ? "Pause" : left < length * 60 ? "Resume" : "Start"}</Button>}
          <Button className="h-11" variant="outline" onClick={reset}><RotateCcw />Reset</Button>
        </div>
        {completed ? <p role="status" className="mt-3 text-center text-sm text-primary">Your completed time is ready to save in the session form.</p> : <Button variant="ghost" disabled={elapsedMin < 1 || completed} onClick={() => { setRunning(false); onLog(elapsedMin, activeSubject); reset(); }} className="mt-2 h-11 w-full text-orange"><Plus />Log completed time{elapsedMin >= 1 ? ` (${elapsedMin} min)` : ""}</Button>}
      </div>
    </Card>
  );
}
