"use client";

import { Badge } from "@/components/ui/badge";
import { createProcess, deleteProcess, updateProcess } from "@/lib/admin/actions/processes";
import type { ProcessRow } from "@/lib/admin/queries";
import { processSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";
import type { Option } from "../form-field";
import { CALENDAR_TYPE_LABELS, toOptions } from "../labels";
import { StaffingBadge } from "@/components/staffing-badge";

export function ProcessesScreen({ rows, brands }: { rows: ProcessRow[]; brands: Option[] }) {
  return (
    <CrudTable<ProcessRow>
      noun="process"
      rows={rows}
      searchText={(r) => `${r.brandName} ${r.name} ${CALENDAR_TYPE_LABELS[r.calendarType]}`}
      searchPlaceholder="Search brand, process or calendar…"
      columns={[
        { header: "Brand", cell: (r) => r.brandName },
        { header: "Process", cell: (r) => <span className="font-medium">{r.name}</span> },
        { header: "Calendar", cell: (r) => <Badge variant="outline">{CALENDAR_TYPE_LABELS[r.calendarType]}</Badge> },
        { header: "Min staff", cell: (r) => r.minStaffDefault, className: "text-right" },
        {
          header: "Employees",
          cell: (r) => (
            <span className="flex items-center justify-end gap-2">
              {r.assigneeCount}
              <StaffingBadge count={r.assigneeCount} />
            </span>
          ),
          className: "text-right",
        },
        { header: "Rules", cell: (r) => r.ruleCount, className: "text-right" },
      ]}
      fields={() => [
        { name: "brandId", label: "Brand", type: "select", options: brands, placeholder: "Choose a brand" },
        { name: "name", label: "Process name", type: "text", placeholder: "CS, ACC, Retention, NDR…" },
        { name: "calendarType", label: "Calendar", type: "select", options: toOptions(CALENDAR_TYPE_LABELS), hint: "Which days the client needs this work done." },
        { name: "minStaffDefault", label: "Minimum staff per open day", type: "number", min: 1, max: 50, hint: "Coverage rules can override this for a weekday or a date." },
      ]}
      schema={processSchema}
      emptyValues={{ brandId: "", name: "", calendarType: "", minStaffDefault: 1 }}
      toValues={(r) => ({ brandId: r.brandId, name: r.name, calendarType: r.calendarType, minStaffDefault: r.minStaffDefault })}
      create={createProcess}
      update={updateProcess}
      remove={deleteProcess}
      describe={(r) => `${r.brandName} (${r.name})`}
    />
  );
}
