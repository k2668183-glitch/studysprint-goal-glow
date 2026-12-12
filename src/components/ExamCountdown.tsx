import { useEffect, useState } from "react";
import { CalendarDays, Pencil, Trash2 } from "lucide-react";
import { DeleteConfirmation } from "@/components/DeleteConfirmation";
import { Button } from "@/components/ui/button";
import { addDays, daysBetween, validateExam, type Exam } from "@/lib/study";

export function ExamCountdown({ exam, today, onChange }: { exam: Exam | null; today: string; onChange: (exam: Exam | null) => void }) {
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(exam?.name ?? "");
  const [date, setDate] = useState(exam?.date ?? "");
  const [errors, setErrors] = useState<ReturnType<typeof validateExam>>({});
  useEffect(() => { setName(exam?.name ?? ""); setDate(exam?.date ?? ""); setErrors({}); setEditing(false); }, [exam]);
  const remaining = exam ? daysBetween(today, exam.date) : 0;
  return <section className="glass-card min-w-0 p-4 sm:p-5" data-accent="amber" aria-labelledby="exam-title">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <h2 id="exam-title" className="flex min-w-0 items-center gap-2 font-display font-semibold"><CalendarDays className="h-4 w-4 shrink-0 text-orange" />Exam countdown</h2>
      {exam && !editing && <div className="flex shrink-0"><Button size="icon" variant="ghost" aria-label="Edit exam" title="Edit exam" onClick={() => setEditing(true)}><Pencil /></Button><Button size="icon" variant="ghost" aria-label="Remove exam" title="Remove exam" onClick={() => setConfirm(true)}><Trash2 /></Button></div>}
    </div>
    {!editing && (exam ? <div className="mt-3"><p className="break-words font-medium">{exam.name}</p><p className="mt-2 font-display text-3xl font-bold text-orange">{remaining > 0 ? `${remaining} ${remaining === 1 ? "day" : "days"} left` : remaining === 0 ? "Exam today" : "Exam passed"}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(exam.date + "T00:00").toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}</p></div> : <Button variant="outline" className="mt-4 h-11 w-full" onClick={() => setEditing(true)}><CalendarDays />Set an exam</Button>)}
    {editing && <form noValidate className="mt-4 space-y-3" onSubmit={(event) => {
      event.preventDefault(); const proposed = { name: name.trim(), date }; const nextErrors = validateExam(proposed, today); setErrors(nextErrors);
      if (!Object.keys(nextErrors).length) { onChange(proposed); setEditing(false); }
    }}>
      <div><label htmlFor="exam-name" className="lbl">Exam name</label><input id="exam-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="field w-full" aria-invalid={!!errors.name} />{errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}</div>
      <div><label htmlFor="exam-date" className="lbl">Exam date</label><input id="exam-date" type="date" min={addDays(today, 1)} value={date} onChange={(e) => setDate(e.target.value)} className="field min-w-0 w-full" aria-invalid={!!errors.date} />{errors.date && <p className="mt-1 text-xs text-destructive">{errors.date}</p>}</div>
      <div className="grid grid-cols-2 gap-2"><Button type="submit" className="h-11">Save exam</Button><Button type="button" variant="outline" className="h-11" onClick={() => { setName(exam?.name ?? ""); setDate(exam?.date ?? ""); setErrors({}); setEditing(false); }}>Cancel</Button></div>
    </form>}
    <DeleteConfirmation description={confirm ? "Your exam countdown will be removed." : null} onCancel={() => setConfirm(false)} onDelete={() => { onChange(null); setConfirm(false); }} />
  </section>;
}