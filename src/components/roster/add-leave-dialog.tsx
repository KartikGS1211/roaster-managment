"use client";

// "Add leave" on the roster page: employee, dates, type and status (APPROVED by default).

import { useState, type FormEvent } from "react";
import { LEAVE_STATUS_LABELS, LEAVE_TYPE_LABELS } from "@/components/admin/labels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LEAVE_STATUSES, LEAVE_TYPES, type LeaveStatus, type LeaveType } from "@/lib/types";
import type { LeaveBody } from "./use-roster-edits";

type Option = { value: string; label: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: Option[];
  firstDate: string;
  lastDate: string;
  busy: boolean;
  /** Resolves true when saved (the dialog then closes); false keeps it open for corrections. */
  onSubmit: (leave: LeaveBody) => Promise<boolean>;
};

export function AddLeaveDialog({ open, onOpenChange, employees, firstDate, lastDate, busy, onSubmit }: Props) {
  const [employeeId, setEmployeeId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [type, setType] = useState<LeaveType>("PLANNED");
  const [status, setStatus] = useState<LeaveStatus>("APPROVED");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setEmployeeId("");
    setFromDate("");
    setToDate("");
    setType("PLANNED");
    setStatus("APPROVED");
    setNote("");
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!employeeId) return setError("Choose an employee.");
    if (!fromDate) return setError("From date is required.");
    const to = toDate || fromDate;
    if (to < fromDate) return setError("To date must be on or after From date.");
    setError(null);
    const saved = await onSubmit({ employeeId, fromDate, toDate: to, type, status, ...(note.trim() && { note: note.trim() }) });
    if (saved) {
      reset();
      onOpenChange(false);
    }
  }

  const typeItems = LEAVE_TYPES.map((t) => ({ value: t, label: LEAVE_TYPE_LABELS[t] }));
  const statusItems = LEAVE_STATUSES.map((s) => ({ value: s, label: LEAVE_STATUS_LABELS[s] }));

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Add leave</DialogTitle>
            <DialogDescription>
              Only this employee&apos;s leave days change in the roster. Every other cell, including hand edits, stays as it is.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-1.5">
            <Label id="leave-employee-label">Employee</Label>
            <Select items={employees} value={employeeId || null} onValueChange={(v) => setEmployeeId((v as string) ?? "")}>
              <SelectTrigger aria-labelledby="leave-employee-label" className="w-full">
                <SelectValue placeholder="Choose an employee" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {employees.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    {e.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="leave-from">From</Label>
              <Input id="leave-from" type="date" min={firstDate} max={lastDate} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="leave-to">To</Label>
              <Input id="leave-to" type="date" min={fromDate || firstDate} max={lastDate} value={toDate} placeholder="Same day" onChange={(e) => setToDate(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label id="leave-type-label">Type</Label>
              <Select items={typeItems} value={type} onValueChange={(v) => v && setType(v as LeaveType)}>
                <SelectTrigger aria-labelledby="leave-type-label" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {typeItems.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label id="leave-status-label">Status</Label>
              <Select items={statusItems} value={status} onValueChange={(v) => v && setStatus(v as LeaveStatus)}>
                <SelectTrigger aria-labelledby="leave-status-label" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {statusItems.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="leave-note">Note (optional)</Label>
            <Input id="leave-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Add leave"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
