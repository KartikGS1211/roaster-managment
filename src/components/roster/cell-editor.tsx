"use client";

// One shared popover for the whole grid: opened next to the clicked cell, lists the statuses.

import { cn } from "cn";
import { Check } from "lucide-react";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { formatDisplayDate } from "@/lib/dates";
import type { GridCell } from "@/lib/rosters/grid";
import { ENTRY_STATUSES, type EntryStatus } from "@/lib/types";
import { StatusCell } from "./status-cell";
import { STATUS_STYLES } from "./status-styles";

export type EditTarget = { employeeId: string; date: string; name: string; anchor: HTMLElement };

type Props = {
  target: EditTarget | null;
  cell: GridCell | undefined;
  disabled: boolean;
  onPick: (status: EntryStatus) => void;
  onClose: () => void;
};

export function CellEditor({ target, cell, disabled, onPick, onClose }: Props) {
  return (
    <Popover open={!!target} onOpenChange={(open) => !open && onClose()}>
      <PopoverContent anchor={target?.anchor} side="bottom" collisionPadding={12} className="w-[min(14rem,calc(100vw-2rem))] gap-1.5 p-2">
        {target && (
          <>
            <div className="px-1 pb-1">
              <p className="font-medium leading-5">{target.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatDisplayDate(target.date)}
                {cell?.isManual && " · edited by hand"}
              </p>
            </div>
            <div role="group" aria-label="Set status" className="flex flex-col">
              {ENTRY_STATUSES.map((status: EntryStatus) => {
                const current = cell?.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    disabled={disabled}
                    aria-pressed={current}
                    onClick={() => onPick(status)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted disabled:opacity-50",
                      current && "font-medium",
                    )}
                  >
                    <StatusCell status={status} className="w-7 shrink-0" />
                    <span className="flex-1">{STATUS_STYLES[status].label}</span>
                    {current && <Check className="size-4 text-muted-foreground" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
