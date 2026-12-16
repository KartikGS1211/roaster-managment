"use client";

// State for manual edits on the Company grid. A changed cell shows its new status at once
// (optimistic); the server's answer then supplies the fresh issues. An edit that adds HARD issues
// waits in `warning` until the user keeps it (confirm) or reverts it (cancel).

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import type { LastEdit } from "@/lib/rosters/edits";
import { cellKey, type GridCell } from "@/lib/rosters/grid";
import { newHardIssues } from "@/lib/rosters/issues-view";
import type { EntryStatus, Issue, RosterEntry } from "@/lib/types";

type ServerState = { changed: RosterEntry[]; issues: Issue[]; lastEdit: LastEdit | null };
export type EditWarning = { editId: string; employeeId: string; date: string; status: EntryStatus; issues: Issue[] };

async function call<T extends ServerState>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error?.message ?? `The server answered ${res.status}. Nothing was changed.`);
  return json as T;
}

type Options = { rosterId: string; cells: Record<string, GridCell>; issues: Issue[]; lastEdit: LastEdit | null };

export function useRosterEdits({ rosterId, cells, issues: serverIssues, lastEdit: serverLastEdit }: Options) {
  const router = useRouter();
  // Cells the user changed, as last confirmed by the server (or optimistically, while saving).
  const [overrides, setOverrides] = useState<Record<string, GridCell>>({});
  const [state, setState] = useState({ issues: serverIssues, lastEdit: serverLastEdit });
  const [fromServer, setFromServer] = useState(serverIssues);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<EditWarning | null>(null);

  // A page refresh brings fresh server data: start from it again.
  if (fromServer !== serverIssues) {
    setFromServer(serverIssues);
    setState({ issues: serverIssues, lastEdit: serverLastEdit });
  }

  const cellAt = (employeeId: string, date: string) => overrides[cellKey(employeeId, date)] ?? cells[cellKey(employeeId, date)];

  function apply(res: ServerState) {
    setOverrides((o) => {
      const next = { ...o };
      for (const e of res.changed) next[cellKey(e.employeeId, e.date)] = { status: e.status, isManual: e.isManual };
      return next;
    });
    setState({ issues: res.issues, lastEdit: res.lastEdit });
    startTransition(() => router.refresh()); // header counts and the issue filter lists
  }

  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    setBusy(true);
    try {
      return await work();
    } finally {
      setBusy(false);
    }
  }

  /** Changes one cell. Resolves to the new HARD issues (empty when none) or throws a readable error. */
  function edit(employeeId: string, date: string, status: EntryStatus) {
    const key = cellKey(employeeId, date);
    const before = cellAt(employeeId, date);
    if (!before || before.status === status) return Promise.resolve(null);
    const issuesBefore = state.issues;
    setOverrides((o) => ({ ...o, [key]: { status, isManual: true } }));

    return run(async () => {
      try {
        const res = await call<ServerState & { editId: string | null }>(`/api/roster/${rosterId}/entry`, "PATCH", { employeeId, date, status });
        apply(res);
        const added = newHardIssues(issuesBefore, res.issues);
        if (added.length > 0 && res.editId) setWarning({ editId: res.editId, employeeId, date, status, issues: added });
        return added;
      } catch (error) {
        setOverrides((o) => ({ ...o, [key]: before })); // put the cell back
        throw error;
      }
    });
  }

  /** Keeps the edit that raised the warning. Returns the warning so the caller can point at it. */
  function confirmWarning() {
    const kept = warning;
    setWarning(null);
    return kept;
  }

  /** Reverts the edit that raised the warning. */
  function cancelWarning() {
    const pending = warning;
    if (!pending) return Promise.resolve(null);
    return run(async () => {
      const res = await call<ServerState>(`/api/roster/${rosterId}/undo`, "POST", { editId: pending.editId });
      apply(res);
      setWarning(null);
      return res;
    });
  }

  const undo = () => run(async () => {
    const res = await call<ServerState & { undone: { employeeId: string; date: string; status: EntryStatus } }>(`/api/roster/${rosterId}/undo`, "POST");
    apply(res);
    return res.undone;
  });

  const reset = () => run(async () => {
    const res = await call<ServerState & { resetCount: number; untraceable: number }>(`/api/roster/${rosterId}/reset-manual`, "POST");
    apply(res);
    return res;
  });

  const mergedCells = { ...cells, ...overrides };
  const manualCount = Object.values(mergedCells).filter((c) => c.isManual).length;

  return { cells: mergedCells, cellAt, issues: state.issues, lastEdit: state.lastEdit, manualCount, busy, warning, edit, confirmWarning, cancelWarning, undo, reset };
}
