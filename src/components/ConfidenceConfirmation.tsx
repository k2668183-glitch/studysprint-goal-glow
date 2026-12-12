import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export function ConfidenceConfirmation({ minutes, onLower, onConfirm, onClose }: { minutes: number | null; onLower: () => void; onConfirm: () => void; onClose: () => void }) {
  return <AlertDialog open={minutes !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg">
      <AlertDialogTitle>Quick Confidence Check</AlertDialogTitle>
      <AlertDialogDescription>You only logged {minutes} minutes for this session. Are you sure you want to rate your confidence 5/5?</AlertDialogDescription>
      <div className="grid gap-2">
        <AlertDialogCancel className="mt-0 h-11" onClick={onLower}>No, lower to 4</AlertDialogCancel>
        <AlertDialogAction className="h-11" onClick={onConfirm}>Yes, keep 5/5</AlertDialogAction>
      </div>
    </AlertDialogContent>
  </AlertDialog>;
}