"use client";

// State for manual edits on the Company grid. A changed cell shows its new status at once
// (optimistic); the server's answer then supplies the fresh issues. An edit that adds HARD issues
// waits in `warning` until the user keeps it (confirm) or reverts it (cancel).

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import type { LastEdit } from "@/lib/rosters/edits";
import { cellKey, type GridCell } from "@/lib/rosters/grid";
import { newHardIssues } from "@/lib/rosters/issues-view";
import type { LeaveImpact } from "@/lib/rosters/leave-impact";
import type { EntryStatus, Issue, LeaveStatus, LeaveType, RosterEntry } from "@/lib/types";

type ServerState = { changed: RosterEntry[]; issues: Issue[]; lastEdit: LastEdit | null };
export type EditWarning = {
  editId: string;
  employeeId: string;
  date: string;
  status: EntryStatus;
  issues: Issue[];
  /** Set for "Assign backup": what was assigned, e.g. "Chai Tales (ACC)". */
  coverFor?: string;
};

export type LeaveBody = { employeeId: string; fromDate: string; toDate: string; type: LeaveType; status: LeaveStatus; note?: string };
export type LeaveResult = ServerState & {
  employeeId: string;
  changedDays: number;
  replacedManualEdits: number;
  weeks: { from: string; to: string }[];
  impact: LeaveImpact;
};

type AssignResult = ServerState & {
  editId: string;
  assigned: { employeeId: string; name: string; processLabel: string; date: string; temporaryCover: boolean };
  compOffNote: string | null;
};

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

  /**
   * Assigns a suggested backup to a coverage gap. The cell turns WORKING at once; resolves to the
   * server's answer and the new HARD issues it caused (which also open the warning).
   */
  function assignBackup(processId: string, date: string, employeeId: string) {
    const key = cellKey(employeeId, date);
    const before = cellAt(employeeId, date);
    const issuesBefore = state.issues;
    setOverrides((o) => ({ ...o, [key]: { status: "WORKING", isManual: true } }));

    return run(async () => {
      try {
        const res = await call<AssignResult>(`/api/roster/${rosterId}/assign-backup`, "POST", { processId, date, employeeId });
        apply(res);
        const added = newHardIssues(issuesBefore, res.issues);
        if (added.length > 0) {
          setWarning({ editId: res.editId, employeeId, date, status: "WORKING", issues: added, coverFor: res.assigned.processLabel });
        }
        return { res, added };
      } catch (error) {
        if (before) setOverrides((o) => ({ ...o, [key]: before }));
        startTransition(() => router.refresh()); // the suggestions may be out of date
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

  /** Adds a leave to this roster (only that employee's leave days change). */
  const addLeave = (leave: LeaveBody) =>
    run(async () => {
      const res = await call<LeaveResult>(`/api/roster/${rosterId}/leave`, "POST", leave);
      apply(res);
      return res;
    });

  /** Re-runs the generator for the weeks touching from..to only (manual cells are kept). */
  const regenerateWeek = (range: { from: string; to: string }) =>
    run(async () => {
      const res = await call<ServerState & { changedCells: number; message: string }>(`/api/roster/${rosterId}/regenerate-week`, "POST", range);
      apply(res);
      return res;
    });

  const reset = () => run(async () => {
    const res = await call<ServerState & { resetCount: number; untraceable: number }>(`/api/roster/${rosterId}/reset-manual`, "POST");
    apply(res);
    return res;
  });

  const mergedCells = { ...cells, ...overrides };
  const manualCount = Object.values(mergedCells).filter((c) => c.isManual).length;

  return {
    cells: mergedCells,
    cellAt,
    issues: state.issues,
    lastEdit: state.lastEdit,
    manualCount,
    busy,
    warning,
    edit,
    assignBackup,
    addLeave,
    regenerateWeek,
    confirmWarning,
    cancelWarning,
    undo,
    reset,
  };
}
