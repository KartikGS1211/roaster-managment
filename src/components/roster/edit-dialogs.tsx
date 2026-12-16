"use client";

// Two confirmations for manual edits: "this change adds HARD issues" and "reset all manual edits".

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ISSUE_EXPLANATIONS } from "@/lib/rosters/issues-view";
import type { Issue } from "@/lib/types";

type NewIssuesProps = { change: string | null; issues: Issue[]; busy: boolean; onConfirm: () => void; onCancel: () => void };

/** Escape, the close button and Cancel all revert the change: keeping it takes an explicit Confirm. */
export function NewIssuesDialog({ change, issues, busy, onConfirm, onCancel }: NewIssuesProps) {
  return (
    <Dialog open={change !== null} onOpenChange={(open) => !open && !busy && onCancel()} disablePointerDismissal>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-700">
            <AlertTriangle className="size-5" />
            This change creates {issues.length} new HARD issue{issues.length === 1 ? "" : "s"}
          </DialogTitle>
          <DialogDescription>{change}. Keep it anyway, or cancel to put the cell back?</DialogDescription>
        </DialogHeader>
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {issues.map((i) => (
            <li key={i.id} className="rounded-md border border-red-200 bg-red-50 p-2.5 text-sm">
              <p>{i.message}</p>
              <p className="mt-1 text-xs text-muted-foreground">{ISSUE_EXPLANATIONS[i.type]}</p>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            Cancel (revert)
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>
            Confirm, keep change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ResetProps = { open: boolean; count: number; busy: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void };

export function ResetEditsDialog({ open, count, busy, onOpenChange, onConfirm }: ResetProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset manual edits?</DialogTitle>
          <DialogDescription>
            {count} cell{count === 1 ? "" : "s"} edited by hand will go back to what the generator produced, and the edit history
            (Undo) is cleared. Issues are checked again afterwards.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Keep edits
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>
            Reset {count} edit{count === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
