import { useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { SubjectBadge } from "@/components/SubjectBadge";
import { inLast7, type Session } from "@/lib/study";
import { studyChartRows } from "@/lib/study-chart";

const time = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;

function ChartTooltip({ active, label, payload }: { active?: boolean; label?: string | number; payload?: readonly { name?: string; value?: string | number; color?: string }[] }) {
  if (!active || !payload?.length) return null;
  return <div className="glass-card max-w-64 p-3 text-xs text-popover-foreground">
    <p className="mb-2 font-semibold">{label}</p>
    {payload.filter((item) => Number(item.value) > 0).map((item) => <p key={item.name} className="flex items-center gap-2 py-1"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} /><span className="min-w-0 break-words">{item.name}: {item.value} min</span></p>)}
  </div>;
}

export function StudyProgress({ sessions, today }: { sessions: Session[]; today: string }) {
  const [range, setRange] = useState<"today" | "week">("week");
  const [selection, setSelection] = useState<{ date: string; subject: string } | null>(null);
  const scoped = sessions.filter((session) => range === "today" ? session.date === today : inLast7(session.date, today));
  const { subjects, rows } = studyChartRows(scoped, today, range);
  const selected = selection ? subjects.find((item) => item.subject === selection.subject) : null;
  const selectedRow = rows.find((row) => row.date === selection?.date);
  const selectedMinutes = selected && selectedRow ? Number(selectedRow[selected.key] ?? 0) : 0;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display text-2xl font-semibold">Your progress</h2><p className="mt-1 text-sm text-muted-foreground">Every subject. Every focused minute.</p></div>
      <div className="flex rounded-xl border border-border bg-secondary/70 p-1" role="group" aria-label="Study time range">
        {(["today", "week"] as const).map((value) => <Button key={value} variant="ghost" aria-pressed={range === value} className={`h-10 px-3 text-xs ${range === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`} onClick={() => { setRange(value); setSelection(null); }}>{value === "today" ? "Today" : "Last 7 Days"}</Button>)}
      </div>
    </div>
    <section aria-label="Study time" className="glass-card min-w-0 p-4 sm:p-5" data-accent="cyan">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h3 className="font-display text-base font-semibold">Study time</h3>
        <p className="text-sm text-muted-foreground">Total <span className="ml-1 font-display text-2xl font-bold text-foreground">{time(scoped.reduce((sum, session) => sum + session.minutes, 0))}</span></p>
      </div>
      <div className="mt-5">
        {!scoped.length ? <p className="py-12 text-center text-sm text-muted-foreground">No study logged {range === "today" ? "today" : "this week"} yet.</p> : <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="min-w-0">
            <div className="h-64 min-w-0" aria-label="Study minutes by day and subject">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ left: -12, right: 4, top: 8, bottom: 4 }} accessibilityLayer={false}>
                  <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                  <YAxis width={42} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--secondary)" }} />
                  {subjects.map((subject) => <Bar key={subject.subject} name={subject.subject} dataKey={subject.key} stackId="study" fill={subject.color} maxBarSize={48} isAnimationActive={false} onClick={(_, index) => { const row = rows[index]; if (row) setSelection({ date: row.date, subject: subject.subject }); }} className="cursor-pointer" />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div aria-live="polite" className="min-h-11 pt-2">
              {selected && selectedMinutes > 0 && <div className="flex flex-wrap items-center gap-2 text-sm"><SubjectBadge subject={selected.subject} /><span className="text-muted-foreground">{selectedMinutes} min · {selection?.date}</span></div>}
            </div>
          </div>
          <div className="min-w-0">
            <div className="mx-auto h-40 w-40" aria-label="Subject study time distribution">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={subjects} dataKey="minutes" nameKey="subject" innerRadius={48} outerRadius={72} paddingAngle={2} stroke="none" isAnimationActive={false}>{subjects.map((subject) => <Cell key={subject.subject} fill={subject.color} />)}</Pie><Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} itemStyle={{ color: "var(--foreground)" }} formatter={(value: number) => `${value} min`} /></PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-3 min-w-0 space-y-3 text-sm">{subjects.map((subject) => <li key={subject.subject} className="min-w-0"><Button variant="ghost" className="h-auto min-h-11 w-full justify-between gap-3 whitespace-normal px-0" aria-label={`Show ${subject.subject} study details`} onClick={() => { const row = [...rows].reverse().find((item) => Number(item[subject.key]) > 0); if (row) setSelection({ date: row.date, subject: subject.subject }); }}><SubjectBadge subject={subject.subject} /><span className="shrink-0 text-muted-foreground">{time(subject.minutes)}</span></Button></li>)}</ul>
          </div>
        </div>}
      </div>
    </section>
  </div>;
}
