"use client";

// Header actions of a roster: Export CSVs, Publish (with a "known issues" note when HARD issues
// exist) or Reopen as draft. The server enforces the same rules; these dialogs explain them.

import { Download, Lock, LockOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type HardIssueLine = { id: string; message: string };

type Props = {
  rosterId: string;
  /** e.g. "January 2027 v6" */
  label: string;
  status: "DRAFT" | "PUBLISHED";
  hardIssues: HardIssueLine[];
};

async function post(url: string, body?: unknown): Promise<{ message: string }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error?.message ?? `The server answered ${res.status}. Nothing was changed.`);
  return json;
}

export function RosterActions({ rosterId, label, status, hardIssues }: Props) {
  const router = useRouter();
  const [publishOpen, setPublishOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function reopen() {
    startTransition(async () => {
      try {
        toast.success((await post(`/api/roster/${rosterId}/reopen`)).message);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error), { duration: 12_000 });
      }
    });
  }

  const exportLink = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a className={exportLink} href={`/api/roster/${rosterId}/export/roster`} download>
        <Download /> Export roster CSV
      </a>
      <a className={exportLink} href={`/api/roster/${rosterId}/export/issues`} download>
        <Download /> Export issues CSV
      </a>
      {status === "DRAFT" ? (
        <Button size="sm" onClick={() => setPublishOpen(true)}>
          <Lock /> Publish
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={reopen} disabled={pending}>
          <LockOpen /> {pending ? "Reopening…" : "Reopen as draft"}
        </Button>
      )}
      <PublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        rosterId={rosterId}
        label={label}
        hardIssues={hardIssues}
        onPublished={() => router.refresh()}
      />
    </div>
  );
}

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rosterId: string;
  label: string;
  hardIssues: HardIssueLine[];
  onPublished: () => void;
};

function PublishDialog({ open, onOpenChange, rosterId, label, hardIssues, onPublished }: DialogProps) {
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const blocked = hardIssues.length > 0;
  const canPublish = !pending && (!blocked || note.trim().length > 0);

  function publish() {
    startTransition(async () => {
      try {
        const res = await post(`/api/roster/${rosterId}/publish`, { note: note.trim() || null });
        toast.success(res.message, { duration: 8_000 });
        setNote("");
        onOpenChange(false);
        onPublished();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error), { duration: 12_000 });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{blocked ? `Publishing is blocked: ${hardIssues.length} HARD issue(s)` : `Publish ${label}?`}</DialogTitle>
          <DialogDescription>
            {blocked
              ? "Clients would not be fully covered. Fix these issues first, or publish with known issues and say why below."
              : "Every process has its required coverage. Once published, the roster is read-only until you reopen it as a draft."}
          </DialogDescription>
        </DialogHeader>

        {blocked && (
          <ul
            aria-label="HARD issues"
            className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900"
          >
            {hardIssues.map((i) => (
              <li key={i.id}>{i.message}</li>
            ))}
          </ul>
        )}

        <div className="space-y-1.5">
          <label htmlFor="publish-note" className="text-sm font-medium">
            {blocked ? "Why is it OK to publish with these issues? (required)" : "Note (optional)"}
          </label>
          <textarea
            id="publish-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            rows={3}
            required={blocked}
            placeholder={blocked ? "e.g. Client agreed to reduced Sunday cover this month." : ""}
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant={blocked ? "destructive" : "default"} onClick={publish} disabled={!canPublish}>
            {pending ? "Publishing…" : blocked ? "Publish with known issues" : "Publish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
