"use client";

import { Badge } from "@/components/ui/badge";
import { createBrand, deleteBrand, updateBrand } from "@/lib/admin/actions/brands";
import type { BrandRow } from "@/lib/admin/queries";
import { brandSchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";

export function BrandsScreen({ rows }: { rows: BrandRow[] }) {
  return (
    <CrudTable<BrandRow>
      noun="brand"
      rows={rows}
      searchText={(r) => r.name}
      searchPlaceholder="Search brands…"
      columns={[
        { header: "Brand", cell: (r) => <span className="font-medium">{r.name}</span> },
        {
          header: "Status",
          cell: (r) => (r.active ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Inactive</Badge>),
        },
        { header: "Processes", cell: (r) => r.processCount, className: "text-right w-28" },
      ]}
      fields={() => [
        { name: "name", label: "Brand name", type: "text", placeholder: "Glow Ritual" },
        { name: "active", label: "Active (included in new rosters)", type: "checkbox" },
      ]}
      schema={brandSchema}
      emptyValues={{ name: "", active: true }}
      toValues={(r) => ({ name: r.name, active: r.active })}
      create={createBrand}
      update={updateBrand}
      remove={deleteBrand}
      describe={(r) => r.name}
    />
  );
}
