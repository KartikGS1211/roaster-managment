"use client";

// Right-side sheet listing the roster's issues (HARD first), with filters and "Show in grid".

import { cn } from "cn";
import { AlertTriangle, LocateFixed } from "lucide-react";
import { useMemo, useState } from "react";
import { FilterSelect } from "@/components/admin/filter-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDisplayDate } from "@/lib/dates";
import { filterIssues, ISSUE_EXPLANATIONS, ISSUE_TYPE_LABELS, summaryLine, type IssueFilters } from "@/lib/rosters/issues-view";
import { ISSUE_TYPES, type Issue, type IssueType } from "@/lib/types";
import { BackupSuggestions } from "./backup-suggestions";

type Option = { value: string; label: string };

export type IssuesPanelData = {
  issues: Issue[];
  firstDate: string;
  lastDate: string;
  brands: Option[];
  processes: (Option & { brandId: string })[];
  employees: Option[];
  /** employeeId → name, processId → "Brand (Process)" */
  names: Record<string, string>;
  processLabels: Record<string, string>;
};

/** What a card can do: point at the grid, and (when the roster is editable) assign a backup. */
export type IssueActions = {
  onShow: (issue: Issue) => void;
  onAssign?: (issue: Issue, employeeId: string) => void;
  busy: boolean;
};

type Props = { data: IssuesPanelData; open: boolean; onOpenChange: (open: boolean) => void; actions: IssueActions };

export function IssuesPanel({ data, open, onOpenChange, actions }: Props) {
  const [filters, setFilters] = useState<IssueFilters>({});
  const set = (patch: Partial<IssueFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const shown = useMemo(() => filterIssues(data.issues, filters), [data.issues, filters]);
  const hard = shown.filter((i) => i.severity === "HARD");
  const soft = shown.filter((i) => i.severity === "SOFT");
  const totalHard = data.issues.filter((i) => i.severity === "HARD").length;
  const processOptions = data.processes.filter((p) => !filters.brandId || p.brandId === filters.brandId);
  const typeOptions = ISSUE_TYPES.filter((t) => data.issues.some((i) => i.type === t)).map((t) => ({ value: t, label: ISSUE_TYPE_LABELS[t] }));
  const filtering = Object.values(filters).some(Boolean);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="h-full w-full gap-0 data-[side=right]:inset-x-0 data-[side=right]:sm:left-auto data-[side=right]:sm:max-w-[30rem]">
        <SheetHeader className="sticky top-0 z-10 border-b bg-popover pr-12">
          <SheetTitle>Issues</SheetTitle>
          <SheetDescription className={cn("flex items-center gap-1.5 font-medium", totalHard > 0 ? "text-red-700" : "text-emerald-700")}>
            {totalHard > 0 && <AlertTriangle className="size-4" />}
            {summaryLine(totalHard, data.issues.length - totalHard)}
          </SheetDescription>
        </SheetHeader>

        <div className="grid grid-cols-2 gap-2 border-b p-4">
          <FilterSelect
            className="w-full"
            label="Filter by brand"
            allLabel="All brands"
            options={data.brands}
            value={filters.brandId ?? ""}
            onChange={(v) => set({ brandId: v || undefined, processId: undefined })}
          />
          <FilterSelect
            className="w-full"
            label="Filter by process"
            allLabel="All processes"
            options={processOptions}
            value={filters.processId ?? ""}
            onChange={(v) => set({ processId: v || undefined })}
          />
          <FilterSelect
            className="w-full"
            label="Filter by employee"
            allLabel="All employees"
            options={data.employees}
            value={filters.employeeId ?? ""}
            onChange={(v) => set({ employeeId: v || undefined })}
          />
          <FilterSelect
            className="w-full"
            label="Filter by type"
            allLabel="All types"
            options={typeOptions}
            value={filters.type ?? ""}
            onChange={(v) => set({ type: (v || undefined) as IssueType | undefined })}
          />
          <div className="space-y-1">
            <Label htmlFor="issues-from" className="text-xs text-muted-foreground">From</Label>
            <Input id="issues-from" type="date" min={data.firstDate} max={data.lastDate} value={filters.from ?? ""} onChange={(e) => set({ from: e.target.value || undefined })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="issues-to" className="text-xs text-muted-foreground">To</Label>
            <Input id="issues-to" type="date" min={data.firstDate} max={data.lastDate} value={filters.to ?? ""} onChange={(e) => set({ to: e.target.value || undefined })} />
          </div>
          <div className="col-span-2 flex items-center justify-between text-xs text-muted-foreground">
            <span aria-live="polite">
              Showing {shown.length} of {data.issues.length}
            </span>
            {filtering && (
              <Button variant="ghost" size="xs" onClick={() => setFilters({})}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <Section title="HARD" hint="Client coverage and work-rule limits. Fix these before publishing." issues={hard} data={data} actions={actions} />
          <Section title="SOFT" hint="Employee preferences. Fine to publish, but worth a look." issues={soft} data={data} actions={actions} />
          {shown.length === 0 && <p className="text-sm text-muted-foreground">No issues match these filters.</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}

type SectionProps = { title: "HARD" | "SOFT"; hint: string; issues: Issue[]; data: IssuesPanelData; actions: IssueActions };

function Section({ title, hint, issues, data, actions }: SectionProps) {
  if (issues.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="flex items-baseline gap-2 text-sm font-semibold">
        {title} <span className="font-normal text-muted-foreground">· {issues.length}</span>
      </h3>
      <p className="text-xs text-muted-foreground">{hint}</p>
      <ul className="space-y-2">
        {issues.map((issue) => (
          <IssueCard key={issue.id} issue={issue} data={data} actions={actions} />
        ))}
      </ul>
    </section>
  );
}

function IssueCard({ issue, data, actions }: { issue: Issue; data: IssuesPanelData; actions: IssueActions }) {
  const people = issue.employeeIds.map((id) => data.names[id] ?? "Unknown");
  return (
    <li className="space-y-1.5 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={issue.severity === "HARD" ? "destructive" : "secondary"} className={issue.severity === "SOFT" ? "bg-amber-100 text-amber-800" : ""}>
          {issue.severity}
        </Badge>
        <span className="text-sm font-medium">{ISSUE_TYPE_LABELS[issue.type]}</span>
        {issue.date && <span className="ml-auto text-xs text-muted-foreground">{formatDisplayDate(issue.date)}</span>}
      </div>
      <p className="text-sm">{issue.message}</p>
      <p className="text-xs text-muted-foreground">
        <span className="font-medium">Why this happened:</span> {ISSUE_EXPLANATIONS[issue.type]}
      </p>
      <div className="flex flex-col gap-2 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
        {issue.processId && data.processLabels[issue.processId] && <span className="text-muted-foreground">{data.processLabels[issue.processId]}</span>}
        {people.length > 0 && <span>Affected: {people.join(", ")}</span>}
        <Button variant="outline" size="xs" className="min-h-10 w-full sm:ml-auto sm:min-h-0 sm:w-auto" onClick={() => actions.onShow(issue)} disabled={!issue.date}>
          <LocateFixed /> Show in grid
        </Button>
      </div>
      <BackupSuggestions issue={issue} names={data.names} onAssign={actions.onAssign} busy={actions.busy} />
    </li>
  );
}
