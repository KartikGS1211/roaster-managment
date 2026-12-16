"use client";

// "Delete draft" (one DRAFT roster) and "Delete all drafts except the latest", each behind a
// confirmation dialog. Published rosters never get a delete button; the server refuses them too.

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

async function send(url: string, method: string, body?: unknown): Promise<{ message: string }> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error?.message ?? `The server answered ${res.status}. Nothing was deleted.`);
  return json;
}

type ConfirmProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
};

function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel, onConfirm }: ConfirmProps) {
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription render={<div />}>{children}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={pending} onClick={() => startTransition(onConfirm)}>
            {pending ? "Deleting…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type DeleteDraftProps = {
  rosterId: string;
  /** e.g. "January 2027 v7" */
  label: string;
  /** Where to go afterwards (the roster page leaves for the dashboard); otherwise the page refreshes. */
  redirectTo?: string;
  compact?: boolean;
};

export function DeleteDraftButton({ rosterId, label, redirectTo, compact }: DeleteDraftProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function remove() {
    try {
      const res = await send(`/api/roster/${rosterId}`, "DELETE");
      toast.success(res.message);
      setOpen(false);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error), { duration: 12_000 });
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size={compact ? "icon-sm" : "default"}
        className="text-muted-foreground hover:text-destructive"
        aria-label={`Delete draft ${label}`}
        title="Delete draft"
        onClick={() => setOpen(true)}
      >
        <Trash2 />
        {!compact && "Delete draft"}
      </Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete this draft?" confirmLabel="Delete draft" onConfirm={remove}>
        <p>
          <span className="font-medium text-foreground">{label}</span> will be permanently deleted, together with its roster
          entries, temporary covers and edit history. This cannot be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}

export type PrunableDraft = { id: string; label: string };

export function PruneDraftsButton({ drafts }: { drafts: PrunableDraft[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function prune() {
    try {
      const res = await send("/api/rosters/prune-drafts", "POST", { ids: drafts.map((d) => d.id) });
      toast.success(res.message, { duration: 8_000 });
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error), { duration: 12_000 });
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" disabled={drafts.length === 0} onClick={() => setOpen(true)}>
        <Trash2 /> Delete all drafts except the latest
        {drafts.length > 0 && ` (${drafts.length})`}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete ${drafts.length} older draft(s)?`}
        confirmLabel={`Delete ${drafts.length} draft(s)`}
        onConfirm={prune}
      >
        <p>
          The newest draft of each month and every published roster are kept. These drafts will be permanently deleted, with
          their entries, temporary covers and edit history:
        </p>
        <ul className="mt-2 max-h-48 list-disc space-y-0.5 overflow-y-auto pl-5 text-foreground">
          {drafts.map((d) => (
            <li key={d.id}>{d.label}</li>
          ))}
        </ul>
        <p className="mt-2">This cannot be undone.</p>
      </ConfirmDialog>
    </>
  );
}
