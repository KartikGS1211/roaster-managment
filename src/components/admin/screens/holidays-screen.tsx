"use client";

import { createHoliday, deleteHoliday, updateHoliday } from "@/lib/admin/actions/calendar";
import type { HolidayRow } from "@/lib/admin/queries";
import { holidaySchema } from "@/lib/admin/schemas";
import { CrudTable } from "../crud-table";
import { withYear } from "../labels";

export function HolidaysScreen({ rows }: { rows: HolidayRow[] }) {
  return (
    <CrudTable<HolidayRow>
      noun="holiday"
      rows={rows}
      searchText={(r) => `${r.name} ${withYear(r.date)} ${r.date}`}
      searchPlaceholder="Search by name or date…"
      columns={[
        { header: "Date", cell: (r) => withYear(r.date), className: "w-48" },
        { header: "Holiday", cell: (r) => <span className="font-medium">{r.name}</span> },
      ]}
      fields={() => [
        { name: "date", label: "Date", type: "date" },
        { name: "name", label: "Holiday name", type: "text", placeholder: "Republic Day" },
      ]}
      schema={holidaySchema}
      emptyValues={{ date: "", name: "" }}
      toValues={(r) => ({ date: r.date, name: r.name })}
      create={createHoliday}
      update={updateHoliday}
      remove={deleteHoliday}
      describe={(r) => `${r.name} (${withYear(r.date)})`}
    />
  );
}
