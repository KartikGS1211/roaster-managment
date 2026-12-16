"use client";

import { Badge } from "@/components/ui/badge";
import { createLeave, deleteLeave, updateLeave } from "@/lib/admin/actions/calendar";
import type { LeaveRow } from "@/lib/admin/queries";
import { leaveSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";
import type { Option } from "../form-field";
import { LEAVE_STATUS_LABELS, LEAVE_TYPE_LABELS, toOptions, withYear } from "../labels";

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

export function LeavesScreen({ rows, employees }: { rows: LeaveRow[]; employees: Option[] }) {
  return (
    <CrudTable<LeaveRow>
      noun="leave"
      rows={rows}
      searchText={(r) => `${r.employeeName} ${LEAVE_TYPE_LABELS[r.type]} ${LEAVE_STATUS_LABELS[r.status]} ${r.note ?? ""}`}
      searchPlaceholder="Search employee, type or note…"
      columns={[
        { header: "Employee", cell: (r) => <span className="font-medium">{r.employeeName}</span> },
        { header: "From", cell: (r) => withYear(r.fromDate) },
        { header: "To", cell: (r) => withYear(r.toDate) },
        { header: "Days", cell: (r) => days(r.fromDate, r.toDate), className: "text-right" },
        { header: "Type", cell: (r) => LEAVE_TYPE_LABELS[r.type] },
        {
          header: "Status",
          cell: (r) => <Badge variant={r.status === "APPROVED" ? "default" : "outline"}>{LEAVE_STATUS_LABELS[r.status]}</Badge>,
        },
        { header: "Note", cell: (r) => <span className="text-muted-foreground">{r.note}</span> },
      ]}
      fields={() => [
        { name: "employeeId", label: "Employee", type: "select", options: employees, placeholder: "Choose an employee" },
        { name: "fromDate", label: "From", type: "date" },
        { name: "toDate", label: "To (inclusive)", type: "date" },
        { name: "type", label: "Type", type: "select", options: toOptions(LEAVE_TYPE_LABELS) },
        { name: "status", label: "Status", type: "select", options: toOptions(LEAVE_STATUS_LABELS), hint: "Only approved leave is used when generating rosters." },
        { name: "note", label: "Note (optional)", type: "textarea" },
      ]}
      schema={leaveSchema}
      emptyValues={{ employeeId: "", fromDate: "", toDate: "", type: "PLANNED", status: "APPROVED", note: "" }}
      toValues={(r) => ({ employeeId: r.employeeId, fromDate: r.fromDate, toDate: r.toDate, type: r.type, status: r.status, note: r.note ?? "" })}
      create={createLeave}
      update={updateLeave}
      remove={deleteLeave}
      describe={(r) => `${r.employeeName}, ${withYear(r.fromDate)} – ${withYear(r.toDate)}`}
    />
  );
}
