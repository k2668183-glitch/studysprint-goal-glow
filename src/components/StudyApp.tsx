import { useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  SUBJECTS, addDays, buildAlerts, inLast7, minutesBySubject, sampleSessions, subjectStats, toISO, validateEntry, weakestSubject,
  type EntryErrors, type Session,
} from "@/lib/study";

const KEY = "studysprint.sessions.v1";
const GOAL_KEY = "studysprint.goal.v1";
const COLORS = ["var(--teal)", "var(--orange)", "#8b5cf6", "#38bdf8", "#f43f5e", "#a3e635", "#facc15"];
const fmtH = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

export function StudyApp() {
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [goal, setGoal] = useState(10);
  const today = toISO(new Date());
  const [prefillMin, setPrefill] = useState<{ minutes: number; subject: string } | null>(null);
  const [editing, setEditing] = useState<Session | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      setSessions(raw ? (JSON.parse(raw) as Session[]) : sampleSessions(toISO(new Date())));
      const g = Number(localStorage.getItem(GOAL_KEY));
      if (g > 0) setGoal(g);
    } catch { setSessions(sampleSessions(toISO(new Date()))); }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(sessions)); }, [sessions, ready]);
  useEffect(() => { if (ready) localStorage.setItem(GOAL_KEY, String(goal)); }, [goal, ready]);

  const sorted = useMemo(() => [...sessions].sort((a, b) => (b.date === a.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date))), [sessions]);
  const alerts = useMemo(() => buildAlerts(sorted, goal, today), [sorted, goal, today]);
  const subjects = useMemo(() => [...new Set([...SUBJECTS, ...sessions.map((s) => s.subject)])], [sessions]);

  const save = (s: Session) => {
    setSessions((prev) => (prev.some((p) => p.id === s.id) ? prev.map((p) => (p.id === s.id ? s : p)) : [...prev, s]));
    setEditing(null);
  };

  if (!ready) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary font-display text-lg font-bold text-primary-foreground">S</div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold leading-tight">StudySprint</h1>
              <p className="truncate text-xs text-muted-foreground">Smart Study Planner</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Alerts alerts={alerts} />
          <Dashboard sessions={sorted} goal={goal} setGoal={setGoal} today={today} />
          <History sessions={sorted} subjects={subjects} onEdit={setEditing} onDelete={(id) => setSessions((p) => p.filter((s) => s.id !== id))} />
        </div>
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:self-start">
          <EntryForm key={editing?.id ?? `new-${prefillMin?.minutes ?? ""}-${prefillMin?.subject ?? ""}`} today={today} subjects={subjects} editing={editing} prefill={prefillMin} onSave={save} onCancel={() => setEditing(null)} />
          <FocusTimer subjects={subjects} onLog={(minutes, subject) => { setEditing(null); setPrefill({ minutes, subject }); document.getElementById("entry-form")?.scrollIntoView({ behavior: "smooth" }); }} />
        </aside>
      </main>
      <footer className="pb-8 text-center text-xs text-muted-foreground">Your data stays in this browser.</footer>
    </div>
  );
}

function Card({ title, children, right, id }: { title: string; children: React.ReactNode; right?: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="rounded-2xl border border-border bg-card p-4 shadow-lg sm:p-5">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="truncate font-display text-base font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Alerts({ alerts }: { alerts: ReturnType<typeof buildAlerts> }) {
  if (!alerts.length) return null;
  const style = { inactive: "border-orange/40 bg-orange/10 text-orange", goal: "border-teal/40 bg-teal/10 text-teal", consistency: "border-yellow-400/40 bg-yellow-400/10 text-yellow-300", success: "border-teal/40 bg-teal/15 text-teal" };
  const icon = { inactive: "⏰", goal: "🎯", consistency: "⚠️", success: "✅" };
  return (
    <div className="space-y-2" aria-live="polite">
      {alerts.map((a) => (
        <div key={a.id} role="status" className={`flex gap-3 rounded-xl border px-4 py-3 ${style[a.kind]}`}>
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

function Dashboard({ sessions, goal, setGoal, today }: { sessions: Session[]; goal: number; setGoal: (n: number) => void; today: string }) {
  const [range, setRange] = useState<"today" | "week">("week");
  const week = sessions.filter((s) => inLast7(s.date, today));
  const weekMin = week.reduce((a, s) => a + s.minutes, 0);
  const pct = goal > 0 ? Math.min(100, (weekMin / (goal * 60)) * 100) : 0;
  const scoped = range === "today" ? sessions.filter((s) => s.date === today) : week;
  const scopedMin = scoped.reduce((a, s) => a + s.minutes, 0);
  const bars = range === "week"
    ? Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { label: new Date(d + "T00:00").toLocaleDateString(undefined, { weekday: "short" }), minutes: week.filter((s) => s.date === d).reduce((a, s) => a + s.minutes, 0) }; })
    : scoped.map((s) => ({ label: s.subject.split(" ")[0] ?? s.subject, minutes: s.minutes }));
  const bySub = minutesBySubject(scoped);
  const weak = weakestSubject(sessions);
  const weakStat = weak ? subjectStats(sessions).length : 0;
  const [goalText, setGoalText] = useState(String(goal));
  const goalErr = !(Number(goalText) > 0 && Number(goalText) <= 168) ? "Enter 0.5–168 hours." : "";

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card title="Weekly goal" right={<span className="text-xs text-muted-foreground">Last 7 days</span>}>
        <p className="font-display text-4xl font-bold">{(weekMin / 60).toFixed(1)}<span className="text-lg text-muted-foreground"> / {goal} h</span></p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Weekly goal progress">
          <div className="h-full rounded-full bg-linear-to-r from-teal to-orange transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{Math.round(pct)}% complete</p>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!goalErr) setGoal(Number(goalText)); }}>
          <label className="sr-only" htmlFor="goal">Weekly goal (hours)</label>
          <input id="goal" type="number" step="0.5" value={goalText} onChange={(e) => setGoalText(e.target.value)} className="field min-w-0 flex-1" />
          <button className="btn-primary shrink-0">Set goal</button>
        </form>
        {goalErr && <p className="mt-1 text-xs text-destructive">{goalErr}</p>}
      </Card>

      <Card title="Weakest subject">
        {weak ? (
          <>
            <p className="font-display text-3xl font-bold text-orange">{weak.subject}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-secondary p-3"><p className="text-xs text-muted-foreground">Avg confidence</p><p className="font-semibold">{weak.avgConfidence.toFixed(1)} / 5</p></div>
              <div className="rounded-lg bg-secondary p-3"><p className="text-xs text-muted-foreground">Total time</p><p className="font-semibold">{fmtH(weak.minutes)}</p></div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Ranked across {weakStat} subjects by confidence and time spent, so a confident rating on little study still shows up.</p>
          </>
        ) : <p className="text-sm text-muted-foreground">Log a session to see insights.</p>}
      </Card>

      <div className="md:col-span-2">
        <Card title="Study time" right={
          <div className="flex rounded-lg bg-secondary p-1 text-xs" role="tablist">
            {(["today", "week"] as const).map((r) => (
              <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={`rounded-md px-3 py-1.5 font-medium transition ${range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{r === "today" ? "Today" : "Last 7 Days"}</button>
            ))}
          </div>
        }>
          <p className="mb-3 text-sm text-muted-foreground">Total <span className="font-display text-xl font-bold text-foreground">{fmtH(scopedMin)}</span></p>
          {scoped.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No study logged {range === "today" ? "today" : "this week"} yet.</p> : (
            <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bars} margin={{ left: -20, right: 4, top: 4 }}>
                    <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "var(--secondary)" }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => [`${v} min`, "Studied"]} />
                    <Bar dataKey="minutes" fill="var(--teal)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3">
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={bySub} dataKey="minutes" nameKey="subject" innerRadius={36} outerRadius={58} paddingAngle={2} stroke="none" isAnimationActive={false}>
                        {bySub.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="min-w-0 space-y-1.5 text-xs">
                  {bySub.map((b, i) => (
                    <li key={b.subject} className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="truncate">{b.subject}</span>
                      <span className="text-muted-foreground">{fmtH(b.minutes)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function EntryForm({ today, subjects, editing, prefill, onSave, onCancel }: { today: string; subjects: string[]; editing: Session | null; prefill: { minutes: number; subject: string } | null; onSave: (s: Session) => void; onCancel: () => void }) {
  const [date, setDate] = useState(editing?.date ?? today);
  const [subject, setSubject] = useState(editing?.subject ?? prefill?.subject ?? "");
  const [minutes, setMinutes] = useState(editing ? String(editing.minutes) : prefill ? String(prefill.minutes) : "");
  const [confidence, setConfidence] = useState(editing?.confidence ?? 0);
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errors, setErrors] = useState<EntryErrors>({});
  const [saved, setSaved] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateEntry({ date, subject, minutes, confidence, notes }, today);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSave({ id: editing?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date, subject: subject.trim(), minutes: Math.round(Number(minutes)), confidence, notes: notes.trim() });
    if (!editing) { setMinutes(""); setConfidence(0); setNotes(""); setSaved(true); setTimeout(() => setSaved(false), 2000); }
  };
  const err = (k: keyof EntryErrors) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <Card id="entry-form" title={editing ? "Edit session" : "Log a session"} right={editing && <button onClick={onCancel} className="text-xs text-muted-foreground hover:text-foreground">Cancel</button>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="f-date" className="lbl">Date</label>
          <input id="f-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className="field w-full" aria-invalid={!!errors.date} />
          {err("date")}
        </div>
        <div>
          <label htmlFor="f-subject" className="lbl">Subject</label>
          <input id="f-subject" list="subject-list" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Type or pick a subject" className="field w-full" aria-invalid={!!errors.subject} />
          <datalist id="subject-list">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUBJECTS.map((s) => (
              <button type="button" key={s} onClick={() => setSubject(s)} className={`rounded-full border px-2.5 py-1 text-xs transition ${subject === s ? "border-teal bg-teal/15 text-teal" : "border-border text-muted-foreground hover:border-teal/50"}`}>{s}</button>
            ))}
          </div>
          {err("subject")}
        </div>
        <div>
          <label htmlFor="f-min" className="lbl">Minutes studied</label>
          <input id="f-min" type="number" inputMode="numeric" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="e.g. 45" className="field w-full" aria-invalid={!!errors.minutes} />
          {err("minutes")}
        </div>
        <div>
          <span className="lbl" id="conf-lbl">Confidence</span>
          <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-labelledby="conf-lbl">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={confidence === n} onClick={() => setConfidence(n)} className={`rounded-lg border py-2 text-sm font-semibold transition ${confidence === n ? "border-orange bg-orange text-background" : "border-border bg-secondary text-muted-foreground hover:border-orange/50"}`}>{n}</button>
            ))}
          </div>
          {err("confidence")}
        </div>
        <div>
          <label htmlFor="f-notes" className="lbl">Notes <span className="text-muted-foreground">(optional)</span></label>
          <textarea id="f-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="field w-full resize-none" />
          {err("notes")}
        </div>
        <button type="submit" className="btn-primary w-full py-2.5">{editing ? "Save changes" : "Add session"}</button>
        {saved && <p className="text-center text-xs text-teal">Session saved ✓</p>}
      </form>
    </Card>
  );
}

function History({ sessions, subjects, onEdit, onDelete }: { sessions: Session[]; subjects: string[]; onEdit: (s: Session) => void; onDelete: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [sub, setSub] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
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
        <input aria-label="Search subject or notes" placeholder="Search subject or notes…" value={q} onChange={(e) => setQ(e.target.value)} className="field sm:col-span-2" />
        <select aria-label="Filter by subject" value={sub} onChange={(e) => setSub(e.target.value)} className="field sm:col-span-2">
          <option value="all">All subjects</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label className="text-xs text-muted-foreground">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field mt-1 w-full" /></label>
        <label className="text-xs text-muted-foreground">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field mt-1 w-full" /></label>
        {from && to && from > to && <p className="text-xs text-destructive sm:col-span-2">Start date is after end date.</p>}
        {filtered && <button onClick={() => { setQ(""); setSub("all"); setFrom(""); setTo(""); }} className="justify-self-start text-xs text-teal sm:col-span-2">Clear filters</button>}
      </div>
      {list.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No sessions match.</p> : (
        <ul className="space-y-2">
          {list.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-secondary/50 p-3">
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate font-medium">{s.subject}</p>
                  <span className="shrink-0 rounded bg-orange/15 px-1.5 text-xs text-orange">★{s.confidence}</span>
                </div>
                <p className="text-xs text-muted-foreground">{new Date(s.date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} · <span className="text-teal">{fmtH(s.minutes)}</span></p>
                {s.notes && <p className="mt-0.5 truncate text-xs text-muted-foreground">{s.notes}</p>}
              </div>
              {confirm === s.id ? (
                <div className="flex shrink-0 gap-1">
                  <button onClick={() => { onDelete(s.id); setConfirm(null); }} className="rounded-md bg-destructive px-2.5 py-1.5 text-xs font-medium text-destructive-foreground">Delete</button>
                  <button onClick={() => setConfirm(null)} className="rounded-md px-2 py-1.5 text-xs text-muted-foreground">Keep</button>
                </div>
              ) : (
                <div className="flex shrink-0 gap-1">
                  <button aria-label={`Edit ${s.subject} session`} onClick={() => { onEdit(s); document.getElementById("entry-form")?.scrollIntoView({ behavior: "smooth" }); }} className="rounded-md border border-border px-2.5 py-1.5 text-xs hover:border-teal hover:text-teal">Edit</button>
                  <button aria-label={`Delete ${s.subject} session`} onClick={() => setConfirm(s.id)} className="rounded-md border border-border px-2.5 py-1.5 text-xs hover:border-destructive hover:text-destructive">Delete</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function FocusTimer({ subjects, onLog }: { subjects: string[]; onLog: (min: number, subject: string) => void }) {
  const [length, setLength] = useState(25);
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState(subjects[0] ?? "");
  const endRef = useRef(0);
  useEffect(() => {
    if (!running) return;
    endRef.current = Date.now() + left * 1000;
    const t = setInterval(() => {
      const rem = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setLeft(rem);
      if (rem === 0) setRunning(false);
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const elapsedMin = Math.floor((length * 60 - left) / 60);
  const pct = 1 - left / (length * 60);
  const R = 52, C = 2 * Math.PI * R;

  return (
    <Card title="Focus timer" right={
      <div className="flex gap-1">{[15, 25, 50].map((m) => (
        <button key={m} disabled={running} onClick={() => { setLength(m); setLeft(m * 60); }} className={`rounded-md px-2 py-1 text-xs disabled:opacity-50 ${length === m ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>{m}m</button>
      ))}</div>
    }>
      <div className="flex flex-col items-center">
        <div className="relative h-36 w-36">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--secondary)" strokeWidth="8" />
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--teal)" strokeWidth="8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} className="transition-[stroke-dashoffset]" />
          </svg>
          <div className="absolute inset-0 grid place-items-center font-display text-3xl font-bold tabular-nums">
            {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
          </div>
        </div>
        <select aria-label="Timer subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="field mt-4 w-full">
          {subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
        <div className="mt-3 grid w-full grid-cols-2 gap-2">
          <button onClick={() => setRunning((r) => !r)} disabled={left === 0} className="btn-primary py-2 disabled:opacity-50">{running ? "Pause" : left < length * 60 ? "Resume" : "Start"}</button>
          <button onClick={() => { setRunning(false); setLeft(length * 60); }} className="rounded-lg border border-border py-2 text-sm hover:bg-secondary">Reset</button>
        </div>
        <button disabled={elapsedMin < 1} onClick={() => { setRunning(false); onLog(elapsedMin, subject); setLeft(length * 60); }} className="mt-2 w-full rounded-lg bg-orange/15 py-2 text-sm font-medium text-orange disabled:opacity-40">
          Log completed time{elapsedMin >= 1 ? ` (${elapsedMin} min)` : ""}
        </button>
      </div>
    </Card>
  );
}
