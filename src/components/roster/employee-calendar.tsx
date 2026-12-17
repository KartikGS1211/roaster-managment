import { cn } from "cn";
import { LEAVE_TYPE_LABELS } from "@/components/admin/labels";
import type { EmployeeMonth } from "@/lib/rosters/views";
import { StatusCell } from "./status-cell";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** One employee's month, Monday-first: status, holidays, approved leave and comp-off credits. */
export function EmployeeCalendar({ weeks }: { weeks: EmployeeMonth["weeks"] }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="grid grid-cols-7 border-b bg-muted/50 text-xs font-medium">
        {WEEKDAYS.map((d) => (
          <div key={d} className={cn("px-1 py-1.5 text-center text-[10px] sm:px-2 sm:text-xs", d === "Sun" && "text-rose-700")}>
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week, w) => (
        <div key={w} className="grid grid-cols-7 border-b last:border-b-0">
          {week.map((day, i) =>
            day ? (
              <div
                key={day.date}
                className={cn("min-h-20 min-w-0 space-y-1 border-r p-1 last:border-r-0 sm:min-h-24 sm:p-1.5", i === 6 && "bg-rose-50/50", day.holiday && "bg-sky-50")}
              >
                <div className={cn("text-sm font-medium", i === 6 && "text-rose-700")}>{day.day}</div>
                <StatusCell size="md" status={day.status} isManual={day.isManual} className="justify-start" />
                {day.holiday && <div className="truncate text-[10px] leading-tight text-sky-800 sm:text-[11px]" title={day.holiday}>{day.holiday}</div>}
                {day.leaveType && <div className="truncate text-[10px] text-orange-800 sm:text-[11px]" title={`${LEAVE_TYPE_LABELS[day.leaveType]} leave (approved)`}>{LEAVE_TYPE_LABELS[day.leaveType]} leave</div>}
                {day.compOff && (
                  <div className="inline-block rounded bg-violet-100 px-1 text-[10px] font-medium text-violet-800">
                    +1 comp-off ({day.compOff === "HOLIDAY" ? "holiday" : "Sunday"} worked)
                  </div>
                )}
              </div>
            ) : (
              <div key={`blank-${i}`} className="min-h-20 border-r bg-muted/30 last:border-r-0 sm:min-h-24" />
            ),
          )}
        </div>
      ))}
    </div>
  );
}
