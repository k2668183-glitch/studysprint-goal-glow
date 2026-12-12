import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export function DeleteConfirmation({ description, onCancel, onDelete }: { description: string | null; onCancel: () => void; onDelete: () => void }) {
  return <AlertDialog open={description !== null} onOpenChange={(open) => { if (!open) onCancel(); }}><AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg"><AlertDialogTitle>Are you sure you want to delete this?</AlertDialogTitle><AlertDialogDescription>{description} This cannot be undone.</AlertDialogDescription><div className="grid grid-cols-2 gap-2"><AlertDialogCancel className="mt-0 h-11" onClick={onCancel}>Cancel</AlertDialogCancel><AlertDialogAction className="h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onDelete}>Delete</AlertDialogAction></div></AlertDialogContent></AlertDialog>;
}
