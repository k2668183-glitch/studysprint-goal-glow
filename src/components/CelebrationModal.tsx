import { useEffect, useRef } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface Celebration {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
}

export function CelebrationModal({ celebration, onClose }: { celebration: Celebration | null; onClose: () => void }) {
  const keepGoingRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!celebration) return;
    keepGoingRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [celebration, onClose]);

  if (!celebration) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        aria-describedby="celebration-body"
        className="celebration-modal glass-card relative w-full max-w-sm p-6 text-center sm:p-8"
        data-accent="amber"
        onClick={(event) => event.stopPropagation()}
      >
        <Button variant="ghost" size="icon" aria-label="Close celebration" onClick={onClose} className="absolute right-3 top-3 text-muted-foreground"><X /></Button>
        <div className="celebration-sparkle mx-auto grid h-20 w-20 place-items-center rounded-full border border-amber/30 bg-amber/10 text-amber">
          <Sparkles className="h-10 w-10" aria-hidden="true" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-amber">{celebration.eyebrow}</p>
        <h2 id="celebration-title" className="mt-2 font-display text-3xl font-bold">{celebration.title}</h2>
        <p id="celebration-body" className="mt-3 text-sm leading-6 text-muted-foreground">{celebration.body}</p>
        <Button ref={keepGoingRef} onClick={onClose} className="mt-6 h-12 w-full text-base">Keep Going</Button>
      </section>
    </div>
  );
}
