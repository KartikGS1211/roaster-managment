"use client";

import { createPod, deletePod, updatePod } from "@/lib/admin/actions/pods";
import type { PodRow } from "@/lib/admin/queries";
import { podSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";

export function PodsScreen({ rows }: { rows: PodRow[] }) {
  return (
    <CrudTable<PodRow>
      noun="pod"
      rows={rows}
      searchText={(r) => [r.name, r.leadName, ...r.members.map((m) => m.label)].join(" ")}
      searchPlaceholder="Search pods, leads or members…"
      columns={[
        { header: "Pod", cell: (r) => <span className="font-medium">{r.name}</span> },
        { header: "Lead", cell: (r) => r.leadName ?? <span className="text-muted-foreground">No lead</span> },
        { header: "Members", cell: (r) => r.members.length, className: "text-right w-24" },
      ]}
      fields={(row) => [
        { name: "name", label: "Pod name", type: "text", placeholder: "Pod Phoenix" },
        ...(row
          ? [
              {
                name: "leadEmployeeId",
                label: "Pod lead",
                type: "select" as const,
                options: row.members,
                emptyLabel: "No lead",
                hint: row.members.length ? "Only members of this pod can lead it." : "Add employees to this pod first.",
              },
            ]
          : []),
      ]}
      schema={podSchema}
      emptyValues={{ name: "", leadEmployeeId: "" }}
      toValues={(r) => ({ name: r.name, leadEmployeeId: r.leadEmployeeId ?? "" })}
      create={createPod}
      update={updatePod}
      remove={deletePod}
      describe={(r) => r.name}
    />
  );
}
