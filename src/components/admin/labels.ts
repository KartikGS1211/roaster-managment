// Friendly labels for enum values shown in the admin screens.

import { formatDisplayDate } from "@/lib/dates";
import type { AssignmentRole, CalendarType, LeaveStatus, LeaveType } from "@/lib/types";

export const CALENDAR_TYPE_LABELS: Record<CalendarType, string> = {
  ALL_365: "Every day (365)",
  ALL_EXCEPT_HOLIDAYS: "Every day except public holidays",
  OFF_SUN_AND_HOLIDAYS: "Closed Sundays and holidays",
  CUSTOM: "Custom (only days with a coverage rule)",
};

export const ROLE_LABELS: Record<AssignmentRole, string> = { PRIMARY: "Primary", BACKUP: "Backup" };

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = { PLANNED: "Planned", SICK: "Sick", COMP_OFF: "Comp-off" };

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = { REQUESTED: "Requested", APPROVED: "Approved" };

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Turns a label record into select options, keeping the record's order. */
export const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

/** "Fri 1 Jan 2027" */
export const withYear = (date: string) => `${formatDisplayDate(date)} ${date.slice(0, 4)}`;
