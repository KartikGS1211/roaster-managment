"use client";

// The Company tab: legend, edit actions, "Issues" button, the grid, the issues sheet and the
// cell editor. "Show in grid" closes the sheet, outlines the issue's cells and scrolls to them.

import { AlertTriangle, CalendarPlus, ListChecks, RotateCcw, Undo2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDisplayDate } from "@/lib/dates";
import type { LastEdit } from "@/lib/rosters/edits";
import { cellKey, dateColumns, type RosterGrid as Grid } from "@/lib/rosters/grid";
import { issueTarget, ISSUE_TYPE_LABELS } from "@/lib/rosters/issues-view";
import type { EntryStatus, Issue } from "@/lib/types";
import { AddLeaveDialog } from "./add-leave-dialog";
import { CellEditor, type EditTarget } from "./cell-editor";
import { NewIssuesDialog, ResetEditsDialog } from "./edit-dialogs";
import { IssuesPanel, type IssuesPanelData } from "./issues-panel";
import { LeaveImpactBanner } from "./leave-impact-banner";
import { RosterGrid, type GridHighlight } from "./roster-grid";
import { RosterLegend } from "./roster-legend";
import { STATUS_STYLES } from "./status-styles";
import { useRosterEdits, type LeaveBody, type LeaveResult } from "./use-roster-edits";

type Props = {
  rosterId: string;
  month: string;
  editable: boolean;
  grid: Grid;
  issues: IssuesPanelData;
  lastEdit: LastEdit | null;
};

const failed = (error: unknown) => toast.error(error instanceof Error ? error.message : "Something went wrong. Nothing was changed.");

export function CompanyRoster({ rosterId, month, editable, grid, issues: panel, lastEdit: serverLastEdit }: Props) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<{ issue: Issue; highlight: GridHighlight } | null>(null);
  const [target, setTarget] = useState<EditTarget | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveResult, setLeaveResult] = useState<LeaveResult | null>(null);
  const edits = useRosterEdits({ rosterId, cells: grid.cells, issues: panel.issues, lastEdit: serverLastEdit });

  const names = useMemo(() => new Map(grid.pods.flatMap((p) => p.employees.map((e) => [e.id, e.name] as const))), [grid]);
  const describe = (employeeId: string, date: string, status: EntryStatus) =>
    `${names.get(employeeId) ?? "Unknown"} on ${formatDisplayDate(date)} → ${STATUS_STYLES[status].label}`;

  // The grid with edited cells and per-day issue counts from the latest validation.
  const liveGrid = useMemo<Grid>(() => {
    const holidays = grid.dates.flatMap((d) => (d.holiday ? [{ date: d.date, name: d.holiday }] : []));
    return { ...grid, cells: edits.cells, dates: dateColumns(month, holidays, edits.issues) };
  }, [grid, month, edits.cells, edits.issues]);
  const hard = edits.issues.filter((i) => i.severity === "HARD").length;

  function showInGrid(issue: Issue) {
    const t = issueTarget(issue, {
      month,
      dates: liveGrid.dates.map((d) => d.date),
      status: (employeeId, date) => liveGrid.cells[cellKey(employeeId, date)]?.status ?? null,
    });
    setShown({ issue, highlight: { cells: new Set(t.cells), dates: new Set(t.dates), token: Date.now() } });
    setOpen(false);
  }

  async function pick(status: EntryStatus) {
    if (!target) return;
    const { employeeId, date } = target;
    setTarget(null);
    try {
      const added = await edits.edit(employeeId, date, status);
      if (added && added.length === 0) toast.success(`Saved: ${describe(employeeId, date, status)}.`);
    } catch (error) {
      failed(error);
    }
  }

  async function assign(issue: Issue, employeeId: string) {
    if (!issue.processId || !issue.date) return;
    try {
      const out = await edits.assignBackup(issue.processId, issue.date, employeeId);
      if (!out) return;
      const { res, added } = out;
      const what = `${res.assigned.name} is covering ${res.assigned.processLabel} on ${formatDisplayDate(res.assigned.date)}`;
      const extra = [res.assigned.temporaryCover && "Added as a one-day cover.", res.compOffNote].filter(Boolean).join(" ");
      if (added.length === 0) toast.success(`${what}. The gap is closed.${extra ? ` ${extra}` : ""}`);
      else if (extra) toast.info(extra);
    } catch (error) {
      failed(error);
    }
  }

  async function addLeave(leave: LeaveBody) {
    try {
      const res = await edits.addLeave(leave);
      if (!res) return false;
      setLeaveResult(res);
      setShown(null);
      if (res.replacedManualEdits > 0) {
        toast.info(`${res.replacedManualEdits} hand-edited day(s) were replaced by the leave.`);
      }
      return true;
    } catch (error) {
      failed(error);
      return false;
    }
  }

  async function regenerateAffected() {
    if (!leaveResult || leaveResult.weeks.length === 0) return;
    const weeks = leaveResult.weeks;
    try {
      const res = await edits.regenerateWeek({ from: weeks[0].from, to: weeks.at(-1)!.to });
      if (!res) return;
      (res.changedCells > 0 ? toast.success : toast.info)(res.message);
    } catch (error) {
      failed(error);
    }
  }

  const employeeOptions = useMemo(
    () =>
      grid.pods
        .flatMap((p) => p.employees)
        .map((e) => ({ value: e.id, label: e.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [grid],
  );

  function confirmKeep() {
    const kept = edits.confirmWarning();
    if (!kept) return;
    toast.warning(`Kept: ${describe(kept.employeeId, kept.date, kept.status)}. ${kept.issues.length} new HARD issue(s) added.`);
    showInGrid(kept.issues[0]);
  }

  async function cancelKeep() {
    const pending = edits.warning;
    try {
      await edits.cancelWarning();
      if (pending) toast.info(`Reverted: ${names.get(pending.employeeId)} on ${formatDisplayDate(pending.date)} is back as it was.`);
    } catch (error) {
      failed(error);
    }
  }

  async function undo() {
    try {
      const undone = await edits.undo();
      if (undone) toast.info(`Undone: ${describe(undone.employeeId, undone.date, undone.status)}.`);
    } catch (error) {
      failed(error);
    }
  }

  async function reset() {
    try {
      const res = await edits.reset();
      setResetOpen(false);
      if (!res) return;
      const note =
        res.untraceable > 0
          ? ` ${res.untraceable} older edit(s) made before edit history was kept could not be traced back and were left as they are.`
          : "";
      toast.success(`Reset ${res.resetCount} cell(s) to their generated status.${note}`);
    } catch (error) {
      failed(error);
    }
  }

  const last = edits.lastEdit;
  const warning = edits.warning;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <RosterLegend />
        <div className="flex flex-wrap items-center gap-2">
          {editable && (
            <>
              <Button variant="outline" onClick={() => setLeaveOpen(true)} disabled={edits.busy}>
                <CalendarPlus /> Add leave
              </Button>
              <Button
                variant="outline"
                onClick={undo}
                disabled={!last || edits.busy}
                title={last ? `Undo: ${describe(last.employeeId, last.date, last.toStatus)}` : "No manual edit to undo"}
              >
                <Undo2 /> Undo last change
              </Button>
              <Button variant="outline" onClick={() => setResetOpen(true)} disabled={!last || edits.busy}>
                <RotateCcw /> Reset manual edits
              </Button>
            </>
          )}
          <Button variant={hard > 0 ? "destructive" : "outline"} onClick={() => setOpen(true)}>
            {hard > 0 ? <AlertTriangle /> : <ListChecks />}
            Issues · {hard} HARD
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {editable
          ? `Click a cell to change it.${edits.manualCount > 0 ? ` ${edits.manualCount} cell(s) edited by hand.` : ""}${edits.busy ? " Saving and re-checking issues…" : ""}`
          : "This roster is published, so it is read-only. Use \"Reopen as draft\" above to change it."}
      </p>

      {leaveResult && (
        <LeaveImpactBanner
          impact={leaveResult.impact}
          issues={edits.issues}
          weeks={leaveResult.weeks}
          names={panel.names}
          processLabels={panel.processLabels}
          busy={edits.busy}
          onShow={showInGrid}
          onAssign={editable ? assign : undefined}
          onRegenerate={editable ? regenerateAffected : undefined}
          onDismiss={() => setLeaveResult(null)}
        />
      )}

      {shown && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm">
          <span className="font-medium text-red-800">
            {ISSUE_TYPE_LABELS[shown.issue.type]}
            {shown.issue.date && ` · ${formatDisplayDate(shown.issue.date)}`}:
          </span>
          <span className="min-w-0 flex-1">{shown.issue.message}</span>
          <Button size="xs" variant="outline" onClick={() => setOpen(true)}>
            Back to issues
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setShown(null)} aria-label="Clear highlight">
            <X /> Clear
          </Button>
        </div>
      )}

      <RosterGrid
        grid={liveGrid}
        highlight={shown?.highlight ?? null}
        onEditCell={
          editable
            ? (cell, anchor) => !edits.busy && setTarget({ ...cell, anchor, name: names.get(cell.employeeId) ?? "Unknown" })
            : undefined
        }
      />

      <CellEditor
        target={target}
        cell={target ? edits.cellAt(target.employeeId, target.date) : undefined}
        disabled={edits.busy}
        onPick={pick}
        onClose={() => setTarget(null)}
      />
      <NewIssuesDialog
        change={
          warning
            ? warning.coverFor
              ? `${names.get(warning.employeeId) ?? "Unknown"} covering ${warning.coverFor} on ${formatDisplayDate(warning.date)}`
              : describe(warning.employeeId, warning.date, warning.status)
            : null
        }
        issues={warning?.issues ?? []}
        busy={edits.busy}
        onConfirm={confirmKeep}
        onCancel={cancelKeep}
      />
      <AddLeaveDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        employees={employeeOptions}
        firstDate={panel.firstDate}
        lastDate={panel.lastDate}
        busy={edits.busy}
        onSubmit={addLeave}
      />
      <ResetEditsDialog open={resetOpen} count={edits.manualCount} busy={edits.busy} onOpenChange={setResetOpen} onConfirm={reset} />
      <IssuesPanel
        data={{ ...panel, issues: edits.issues }}
        open={open}
        onOpenChange={setOpen}
        actions={{ onShow: showInGrid, onAssign: editable ? assign : undefined, busy: edits.busy }}
      />
    </div>
  );
}
