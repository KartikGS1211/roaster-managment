"use client";

import { Badge } from "@/components/ui/badge";
import { createCoverageRule, deleteCoverageRule, updateCoverageRule } from "@/lib/admin/actions/coverage-rules";
import type { CoverageRuleRow } from "@/lib/admin/queries";
import { coverageRuleSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";
import type { Option, Values } from "../form-field";
import { WEEKDAY_LONG, withYear } from "../labels";

const KIND_OPTIONS = [
  { value: "WEEKDAY", label: "Every week, on a weekday" },
  { value: "DATE", label: "One specific date" },
];
const WEEKDAY_OPTIONS = WEEKDAY_LONG.map((label, i) => ({ value: String(i), label }));

const appliesTo = (r: CoverageRuleRow) => (r.date ? withYear(r.date) : `Every ${WEEKDAY_LONG[r.dayOfWeek ?? 0]}`);

export function CoverageRulesScreen({ rows, processes }: { rows: CoverageRuleRow[]; processes: Option[] }) {
  return (
    <CrudTable<CoverageRuleRow>
      noun="coverage rule"
      rows={rows}
      searchText={(r) => `${r.processLabel} ${appliesTo(r)}`}
      searchPlaceholder="Search process or day…"
      columns={[
        { header: "Process", cell: (r) => <span className="font-medium">{r.processLabel}</span> },
        {
          header: "Applies to",
          cell: (r) => (
            <span className="flex items-center gap-2">
              {appliesTo(r)}
              <Badge variant="outline">{r.date ? "Date" : "Weekly"}</Badge>
            </span>
          ),
        },
        {
          header: "Min staff",
          cell: (r) => (r.minStaff === 0 ? <Badge variant="secondary">0 · closed</Badge> : r.minStaff),
          className: "text-right",
        },
      ]}
      fields={() => [
        { name: "processId", label: "Process", type: "select", options: processes, placeholder: "Choose a process" },
        { name: "kind", label: "Rule applies to", type: "select", options: KIND_OPTIONS },
        { name: "dayOfWeek", label: "Weekday", type: "select", options: WEEKDAY_OPTIONS, placeholder: "Choose a weekday", hidden: (v: Values) => v.kind !== "WEEKDAY" },
        { name: "date", label: "Date", type: "date", hidden: (v: Values) => v.kind !== "DATE" },
        {
          name: "minStaff",
          label: "Minimum staff",
          type: "number",
          min: 0,
          max: 50,
          hint: "Overrides the process default on days it is open. 0 closes the process that day. A date rule beats a weekday rule.",
        },
      ]}
      schema={coverageRuleSchema}
      emptyValues={{ processId: "", kind: "WEEKDAY", dayOfWeek: "", date: "", minStaff: 1 }}
      toValues={(r) => ({
        processId: r.processId,
        kind: r.date ? "DATE" : "WEEKDAY",
        dayOfWeek: r.dayOfWeek === null ? "" : String(r.dayOfWeek),
        date: r.date ?? "",
        minStaff: r.minStaff,
      })}
      create={createCoverageRule}
      update={updateCoverageRule}
      remove={deleteCoverageRule}
      describe={(r) => `${r.processLabel}: ${appliesTo(r)}`}
    />
  );
}
