import { subjectColor } from "@/lib/study-chart";

export function SubjectBadge({ subject, className = "" }: { subject: string; className?: string }) {
  const color = subjectColor(subject);
  return (
    <span
      className={`subject-badge ${className}`}
      style={{
        color,
        borderColor: `color-mix(in oklab, ${color} 32%, transparent)`,
        backgroundColor: `color-mix(in oklab, ${color} 12%, transparent)`,
      }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="min-w-0 break-words">{subject}</span>
    </span>
  );
}
