// Loads one saved roster for the roster pages. Wrapped in React's cache(), so the layout (header,
// tabs) and the active tab share a single database load per request.

import { cache } from "react";
import { getDatesInMonth } from "../dates";
import { prisma } from "../db";
import { AppError } from "../errors";
import type { Issue } from "../types";
import { processLabel } from "../validator/messages";
import { getLastEdit } from "./edits";
import { buildRosterGrid } from "./grid";
import { getRosterWithIssues } from "./queries";
import { indexRoster } from "./views";

async function loadRosterView(rosterId: string) {
  const { roster, entries, issues, summary, input, covers } = await getRosterWithIssues(prisma, rosterId);
  const employeeIds = [...new Set(entries.map((e) => e.employeeId))];

  // Everyone in the saved roster (even if since made inactive), and all pods.
  const [employees, pods, lastEdit] = await Promise.all([
    prisma.employee.findMany({ where: { id: { in: employeeIds } }, select: { id: true, name: true, podId: true }, orderBy: { name: "asc" } }),
    prisma.pod.findMany({ select: { id: true, name: true, leadEmployeeId: true }, orderBy: { name: "asc" } }),
    getLastEdit(prisma, rosterId),
  ]);

  return {
    roster: {
      id: roster.id,
      month: roster.month,
      version: roster.version,
      status: roster.status,
      publishedAt: roster.publishedAt,
      publishNote: roster.publishNote,
      publishedHardIssues: roster.publishedHardIssues,
    },
    entries,
    issues,
    counts: { hard: summary.issues.hard, soft: summary.issues.soft },
    input,
    covers,
    employees,
    pods,
    lastEdit,
  };
}
export type RosterView = Awaited<ReturnType<typeof loadRosterView>>;

export type RosterViewResult = { view: RosterView } | { notFound: true } | { error: string };

/** Never throws for a missing or unreadable roster: the caller decides how to show it. */
export const getRosterView = cache(async (rosterId: string): Promise<RosterViewResult> => {
  try {
    return { view: await loadRosterView(rosterId) };
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return { notFound: true };
    if (error instanceof AppError) return { error: error.message };
    throw error;
  }
});

/** "Brand (Process)" names for every assignment, for tooltips and lists. */
export function namedAssignments(view: RosterView) {
  const processes = new Map(view.input.processes.map((p) => [p.id, p]));
  const brands = new Map(view.input.brands.map((b) => [b.id, b.name]));
  return view.input.assignments.flatMap((a) => {
    const p = processes.get(a.processId);
    return p ? [{ employeeId: a.employeeId, brandName: brands.get(p.brandId) ?? "?", processName: p.name }] : [];
  });
}

/** The company grid, optionally limited to some employees (and the issues that involve them). */
export function rosterGrid(view: RosterView, onlyEmployees?: ReadonlySet<string>) {
  const keep = (id: string) => !onlyEmployees || onlyEmployees.has(id);
  const issues: Issue[] = onlyEmployees ? view.issues.filter((i) => i.employeeIds.some(keep)) : view.issues;
  return buildRosterGrid({
    month: view.roster.month,
    entries: view.entries.filter((e) => keep(e.employeeId)),
    issues,
    employees: view.employees,
    pods: view.pods,
    assignments: namedAssignments(view),
    holidays: view.input.holidays,
  });
}

/** Index for the Pod / Brand / Process / Employee views. */
export function viewIndex(view: RosterView) {
  return indexRoster({
    month: view.roster.month,
    entries: view.entries,
    demand: view.input.demand,
    holidays: view.input.holidays,
    leaves: view.input.leaves,
    assignments: view.input.assignments,
    processes: view.input.processes,
    brands: view.input.brands,
    employees: view.employees,
    settings: view.input.settings,
    temporaryCovers: view.covers,
  });
}

/** The requested id from the URL if it is one of the options, otherwise the first option. */
export function chooseId(ids: string[], requested: string | string[] | undefined): string | null {
  const wanted = Array.isArray(requested) ? requested[0] : requested;
  return wanted && ids.includes(wanted) ? wanted : (ids[0] ?? null);
}

/** What the Issues panel needs: the issues plus filter options limited to brands, processes and people that have issues. */
export function issuesPanelData(view: RosterView) {
  const brandNames = new Map(view.input.brands.map((b) => [b.id, b.name]));
  const processes = new Map(view.input.processes.map((p) => [p.id, p]));
  const names = Object.fromEntries(view.employees.map((e) => [e.id, e.name]));
  const processLabels = Object.fromEntries(
    view.input.processes.map((p) => [p.id, processLabel(brandNames.get(p.brandId) ?? "?", p.name)]),
  );

  const used = (pick: (i: Issue) => (string | undefined)[]) => new Set(view.issues.flatMap(pick).filter((x): x is string => !!x));
  const brandIds = used((i) => [i.brandId]);
  const processIds = used((i) => [i.processId]);
  const employeeIds = used((i) => i.employeeIds);
  const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);
  const dates = getDatesInMonth(view.roster.month);

  return {
    issues: view.issues,
    firstDate: dates[0],
    lastDate: dates.at(-1)!,
    brands: [...brandIds].map((id) => ({ value: id, label: brandNames.get(id) ?? "?" })).sort(byLabel),
    processes: [...processIds]
      .map((id) => ({ value: id, label: processLabels[id] ?? "?", brandId: processes.get(id)?.brandId ?? "" }))
      .sort(byLabel),
    employees: [...employeeIds].map((id) => ({ value: id, label: names[id] ?? "Unknown" })).sort(byLabel),
    names,
    processLabels,
  };
}
