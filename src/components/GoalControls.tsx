import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { validGoalText } from "@/lib/study";

export function GoalControls({ value, daily = false, onChange, onRemove }: { value: number | null; daily?: boolean; onChange: (value: number) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => { setText(value === null ? "" : String(value)); setEditing(false); }, [value]);
  const valid = validGoalText(text, daily);
  const id = daily ? "daily-goal" : "goal";
  if (value !== null && !editing) return <div className="mt-4 grid gap-2"><Button className="h-11 w-full" onClick={() => setEditing(true)}>Change Goal</Button><Button variant="outline" className="h-11 w-full text-muted-foreground" onClick={onRemove}>Remove Goal</Button></div>;
  return <form noValidate className="mt-4 space-y-2" onSubmit={(event) => { event.preventDefault(); if (valid) { onChange(Number(text)); setEditing(false); } }}><label htmlFor={id} className="lbl">{daily ? "Daily" : "Weekly"} goal (hours)</label><input id={id} type="text" inputMode="decimal" maxLength={12} value={text} onChange={(event) => setText(event.target.value)} aria-invalid={text !== "" && !valid} className="field w-full" />{text !== "" && !valid && <p className="text-xs text-destructive">Enter a valid number between {daily ? "0.5 and 16" : "1 and 100"} hours.</p>}<div className={editing ? "grid grid-cols-2 gap-2" : "grid"}><Button type="submit" disabled={!valid} className="h-11">{editing ? "Save Goal" : "Set Goal"}</Button>{editing && <Button type="button" variant="outline" className="h-11" onClick={() => { setText(value === null ? "" : String(value)); setEditing(false); }}>Cancel</Button>}</div></form>;
}
