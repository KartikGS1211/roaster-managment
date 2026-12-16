// Plain data types for the pure scheduler/validator functions.
// Deliberately independent of Prisma: the data layer maps DB rows into these shapes.

/** A calendar date as 'YYYY-MM-DD'. No time of day, no time zone. */
export type DateString = string;

/** A calendar month as 'YYYY-MM'. */
export type MonthString = string;

/** Day of week, 0 = Sunday … 6 = Saturday (same convention as the database). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

// ── Enums (kept in sync with prisma/schema.prisma by tests/types.test.ts) ──

export const CALENDAR_TYPES = ["ALL_365", "ALL_EXCEPT_HOLIDAYS", "OFF_SUN_AND_HOLIDAYS", "CUSTOM"] as const;
export type CalendarType = (typeof CALENDAR_TYPES)[number];

export const ASSIGNMENT_ROLES = ["PRIMARY", "BACKUP"] as const;
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number];

export const LEAVE_TYPES = ["PLANNED", "COMP_OFF", "SICK"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ["REQUESTED", "APPROVED"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const ENTRY_STATUSES = ["WORKING", "WEEKLY_OFF", "HOLIDAY", "LEAVE", "COMP_OFF"] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

// ── Master data ──

export type Employee = {
  id: string;
  name: string;
  podId: string;
  isPodLead: boolean;
  active: boolean;
  maxConsecutiveWorkDays: number;
  weeklyOffsPerWeek: number;
  preferredOffDays: Weekday[];
  preferenceStrength: number;
};

export type Brand = {
  id: string;
  name: string;
  active: boolean;
};

export type Process = {
  id: string;
  brandId: string;
  name: string;
  calendarType: CalendarType;
  minStaffDefault: number;
};

/** Overrides a process's minStaffDefault for a weekday OR a specific date (exactly one is set). */
export type CoverageRule = {
  id: string;
  processId: string;
  dayOfWeek: Weekday | null;
  date: DateString | null;
  minStaff: number;
};

export type Assignment = {
  id: string;
  employeeId: string;
  processId: string;
  role: AssignmentRole;
  allocationPercent: number;
};

export type Holiday = {
  id: string;
  date: DateString;
  name: string;
};

export type Leave = {
  id: string;
  employeeId: string;
  fromDate: DateString;
  toDate: DateString;
  type: LeaveType;
  status: LeaveStatus;
  note: string | null;
};

// ── Roster ──

/** One employee's status on one day. */
/**
 * A one-day cover: the employee counts toward this process on this date only, as if assigned.
 * Created when a backup is assigned to a coverage gap; it belongs to one saved roster.
 */
export type TemporaryCover = { employeeId: string; processId: string; date: DateString };

export type RosterEntry = {
  employeeId: string;
  date: DateString;
  status: EntryStatus;
  /** True when a person edited this cell; the generator must not overwrite it. */
  isManual: boolean;
};

/** Required staff per process per day: demand[processId][date] = minimum staff. 0 = closed. */
export type Demand = Record<string, Record<DateString, number>>;

// ── Validation output ──

export const SEVERITIES = ["HARD", "SOFT"] as const;
/** HARD = client coverage broken; SOFT = employee preference/wellbeing rule broken. */
export type Severity = (typeof SEVERITIES)[number];

export const ISSUE_TYPES = [
  "NO_COVERAGE",
  "UNDER_STAFFED",
  "LEAVE_VS_COVERAGE",
  "DOUBLE_BOOKED",
  "MAX_CONSECUTIVE_DAYS",
  "NO_WEEKLY_OFF",
  "PREFERENCE_VIOLATED",
] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export const SUGGESTION_ACTIONS = [
  "ASSIGN_BACKUP",
  "MOVE_WEEKLY_OFF",
  "SWAP_SHIFT",
  "RESCHEDULE_LEAVE",
  "ADD_ASSIGNMENT",
] as const;
export type SuggestionAction = (typeof SUGGESTION_ACTIONS)[number];

/** A possible fix for an issue, in plain English, with optional pointers for one-click actions. */
export type Suggestion = {
  action: SuggestionAction;
  message: string;
  employeeId?: string;
  processId?: string;
  date?: DateString;
  /** ASSIGN_BACKUP only: ranking score (higher is better) and the plain-English reasons. */
  score?: number;
  reasons?: string[];
};

export type Issue = {
  /** Stable id built from type + process + employee + date; identical input gives identical ids. */
  id: string;
  severity: Severity;
  type: IssueType;
  /** Absent for person-level issues that are not tied to one process (e.g. NO_WEEKLY_OFF). */
  processId?: string;
  brandId?: string;
  date?: DateString;
  employeeIds: string[];
  /** Plain-English explanation shown to the manager. */
  message: string;
  suggestions: Suggestion[];
};

// ── Settings ──

/** Global rules loaded from the Setting table (AGENTS.md rule 3: nothing hard-coded). */
export type SettingsConfig = {
  weeklyOffsPerWeek: number;
  maxConsecutiveWorkDays: number;
  compOffOnHolidayWork: boolean;
};
