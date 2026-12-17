import { STATUS_STYLES } from "./status-styles";

export function RosterLegend() {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-muted-foreground sm:flex sm:flex-wrap sm:items-center sm:gap-x-4">
      {Object.values(STATUS_STYLES).map((s) => (
        <span key={s.code} className="flex items-center gap-1.5">
          <span className={`inline-flex h-5 w-7 items-center justify-center rounded-sm text-[10px] font-semibold ${s.className}`}>{s.code}</span>
          {s.label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-violet-600" /> Edited by hand
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-4 w-5 rounded-sm bg-rose-50 ring-1 ring-rose-200" /> Sunday
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-4 w-5 rounded-sm bg-sky-100 ring-1 ring-sky-300" /> Public holiday
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-1 w-5 rounded-full bg-red-500" /> Day has a HARD issue
      </span>
    </div>
  );
}
