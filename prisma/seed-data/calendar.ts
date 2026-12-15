// Holidays, leaves and default settings. Dates are relative to the NEXT calendar
// month so the sample data stays useful whenever the seed is run.

import type { LeaveType } from "../../src/generated/prisma/client";

/**
 * Sample public holidays per month (1 = January). Fixed-date national holidays
 * are exact; festival dates move every year, so those are approximate.
 * Real dates should be maintained on the Holidays page.
 */
export const HOLIDAYS_BY_MONTH: Record<number, [day: number, name: string][]> = {
  1: [[1, "New Year's Day"], [14, "Makar Sankranti / Pongal"], [26, "Republic Day"]],
  2: [[15, "Maha Shivaratri"], [19, "Chhatrapati Shivaji Maharaj Jayanti"], [27, "Company Foundation Day"]],
  3: [[4, "Holi"], [19, "Gudi Padwa / Ugadi"], [21, "Eid al-Fitr"]],
  4: [[3, "Good Friday"], [14, "Dr. Ambedkar Jayanti"], [26, "Ram Navami"]],
  5: [[1, "Maharashtra Day / May Day"], [12, "Buddha Purnima"], [27, "Eid al-Adha"]],
  6: [[16, "Rath Yatra"], [26, "Muharram"], [30, "Company Wellness Day"]],
  7: [[10, "Company Annual Day"], [17, "Guru Purnima"], [31, "Regional Festival Holiday"]],
  8: [[15, "Independence Day"], [26, "Raksha Bandhan"], [28, "Onam"]],
  9: [[4, "Janmashtami"], [14, "Ganesh Chaturthi"], [25, "Milad-un-Nabi"]],
  10: [[2, "Gandhi Jayanti"], [20, "Dussehra"], [29, "Karva Chauth"]],
  11: [[8, "Diwali"], [9, "Govardhan Puja"], [11, "Bhai Dooj"], [24, "Guru Nanak Jayanti"]],
  12: [[1, "Company Day"], [24, "Christmas Eve"], [25, "Christmas"]],
};

export type SeedLeave = {
  employee: string;
  fromDay: number;
  toDay: number;
  type: LeaveType;
  note: string;
};

// Case 9: four APPROVED leaves for different employees in the next month.
export const LEAVES: SeedLeave[] = [
  // On the single-employee ALL_365 brand (Chai Tales): nobody else is primary, so coverage breaks.
  { employee: "Rohan", fromDay: 10, toDay: 12, type: "PLANNED", note: "Family wedding" },
  // On a multi-employee brand (Glow Ritual CS, shared with Siddharth).
  { employee: "Pooja", fromDay: 16, toDay: 17, type: "PLANNED", note: "Personal work" },
  { employee: "Sneha", fromDay: 5, toDay: 5, type: "SICK", note: "Fever" },
  { employee: "Ishita", fromDay: 21, toDay: 21, type: "COMP_OFF", note: "Worked on a holiday last month" },
];

/** Global configurable rules (AGENTS.md rule 3). */
export const DEFAULT_SETTINGS: Record<string, number | boolean> = {
  weeklyOffsPerWeek: 1,
  maxConsecutiveWorkDays: 6,
  compOffOnHolidayWork: true,
};
