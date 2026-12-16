"use client";

import { Badge } from "@/components/ui/badge";
import { createEmployee, deleteEmployee, updateEmployee } from "@/lib/admin/actions/employees";
import type { EmployeeRow } from "@/lib/admin/queries";
import { employeeSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";
import type { FieldDef, Option } from "../form-field";
import { WEEKDAY_SHORT } from "../labels";

type Defaults = { weeklyOffsPerWeek?: number; maxConsecutiveWorkDays?: number };

export function EmployeesScreen({ rows, pods, defaults }: { rows: EmployeeRow[]; pods: Option[]; defaults: Defaults }) {
  const fields: FieldDef[] = [
    { name: "name", label: "Full name", type: "text", placeholder: "Asha Rao" },
    { name: "podId", label: "Pod", type: "select", options: pods, placeholder: "Choose a pod" },
    { name: "weeklyOffsPerWeek", label: "Weekly offs per week", type: "number", min: 0, max: 7 },
    { name: "maxConsecutiveWorkDays", label: "Max consecutive work days", type: "number", min: 1, max: 31 },
    { name: "preferredOffDays", label: "Preferred days off", type: "weekdays", hint: "A preference only: client coverage comes first." },
    { name: "preferenceStrength", label: "Preference strength (1–5)", type: "number", min: 1, max: 5 },
    { name: "active", label: "Active (included in new rosters)", type: "checkbox" },
  ];

  return (
    <CrudTable<EmployeeRow>
      noun="employee"
      rows={rows}
      searchText={(r) => `${r.name} ${r.podName}`}
      searchPlaceholder="Search by name or pod…"
      columns={[
        {
          header: "Name",
          cell: (r) => (
            <span className="flex items-center gap-2 font-medium">
              {r.name}
              {r.isLead && <Badge variant="secondary">Lead</Badge>}
              {!r.active && <Badge variant="outline">Inactive</Badge>}
            </span>
          ),
        },
        { header: "Pod", cell: (r) => r.podName },
        { header: "Offs / week", cell: (r) => r.weeklyOffsPerWeek, className: "text-right" },
        { header: "Max days in a row", cell: (r) => r.maxConsecutiveWorkDays, className: "text-right" },
        {
          header: "Prefers off",
          cell: (r) => r.preferredOffDays.map((d) => WEEKDAY_SHORT[d]).join(", ") || <span className="text-muted-foreground">—</span>,
        },
        { header: "Assignments", cell: (r) => r.assignmentCount, className: "text-right" },
      ]}
      fields={() => fields}
      schema={employeeSchema}
      // New employees start from the global settings (no hard-coded rules).
      emptyValues={{
        name: "",
        podId: "",
        active: true,
        weeklyOffsPerWeek: defaults.weeklyOffsPerWeek ?? "",
        maxConsecutiveWorkDays: defaults.maxConsecutiveWorkDays ?? "",
        preferredOffDays: [],
        preferenceStrength: 1,
      }}
      toValues={(r) => ({
        name: r.name,
        podId: r.podId,
        active: r.active,
        weeklyOffsPerWeek: r.weeklyOffsPerWeek,
        maxConsecutiveWorkDays: r.maxConsecutiveWorkDays,
        preferredOffDays: r.preferredOffDays,
        preferenceStrength: r.preferenceStrength,
      })}
      create={createEmployee}
      update={updateEmployee}
      remove={deleteEmployee}
      describe={(r) => r.name}
    />
  );
}
