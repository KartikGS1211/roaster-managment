"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { createAssignment, deleteAssignment, updateAssignment } from "@/lib/admin/actions/assignments";
import type { AssignmentRow } from "@/lib/admin/queries";
import { assignmentSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";
import { FilterSelect } from "../filter-select";
import type { Option } from "../form-field";
import { ROLE_LABELS, toOptions } from "../labels";
import { StaffingBadge } from "@/components/staffing-badge";

type Props = { rows: AssignmentRow[]; employees: Option[]; brands: Option[]; processes: Option[] };

export function AssignmentsScreen({ rows, employees, brands, processes }: Props) {
  const [brandId, setBrandId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const soleProcesses = new Set(rows.filter((r) => r.employeesOnProcess === 1).map((r) => r.processId)).size;

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        <Badge variant="secondary">Sole resource</Badge> marks a process only one employee covers: {soleProcesses} of{" "}
        {new Set(rows.map((r) => r.processId)).size} assigned processes. When that person is off, nobody covers it.
      </p>
      <CrudTable<AssignmentRow>
        noun="assignment"
        rows={rows}
        filter={(r) => (!brandId || r.brandId === brandId) && (!employeeId || r.employeeId === employeeId)}
        toolbar={
          <>
            <FilterSelect label="Filter by brand" allLabel="All brands" options={brands} value={brandId} onChange={setBrandId} />
            <FilterSelect label="Filter by employee" allLabel="All employees" options={employees} value={employeeId} onChange={setEmployeeId} />
          </>
        }
        searchText={(r) => `${r.brandName} ${r.processName} ${r.employeeName} ${r.role}`}
        searchPlaceholder="Search…"
        columns={[
          { header: "Brand", cell: (r) => r.brandName },
          { header: "Process", cell: (r) => <span className="font-medium">{r.processName}</span> },
          {
            header: "Employee",
            cell: (r) => (
              <span className="flex items-center gap-2">
                {r.employeeName}
                {!r.employeeActive && <Badge variant="outline">Inactive</Badge>}
              </span>
            ),
          },
          {
            header: "Role",
            cell: (r) => <Badge variant={r.role === "PRIMARY" ? "default" : "outline"}>{ROLE_LABELS[r.role]}</Badge>,
          },
          { header: "Allocation", cell: (r) => `${r.allocationPercent}%`, className: "text-right" },
          {
            header: "Employees per process",
            cell: (r) => (
              <span className="flex items-center justify-end gap-2">
                {r.employeesOnProcess}
                <StaffingBadge count={r.employeesOnProcess} />
              </span>
            ),
            className: "text-right",
          },
        ]}
        fields={() => [
          { name: "employeeId", label: "Employee", type: "select", options: employees, placeholder: "Choose an employee" },
          { name: "processId", label: "Process", type: "select", options: processes, placeholder: "Choose a brand process" },
          { name: "role", label: "Role", type: "select", options: toOptions(ROLE_LABELS), hint: "Backups cover when the primary is off." },
          { name: "allocationPercent", label: "Allocation (%)", type: "number", min: 1, max: 100, hint: "Share of the person's day. An employee's total should not exceed 100%." },
        ]}
        schema={assignmentSchema}
        emptyValues={{ employeeId: employeeId, processId: "", role: "PRIMARY", allocationPercent: 100 }}
        toValues={(r) => ({ employeeId: r.employeeId, processId: r.processId, role: r.role, allocationPercent: r.allocationPercent })}
        create={createAssignment}
        update={updateAssignment}
        remove={deleteAssignment}
        describe={(r) => `${r.employeeName} → ${r.brandName} (${r.processName})`}
      />
    </div>
  );
}
