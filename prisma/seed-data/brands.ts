// Fictional D2C brands, their processes, and who works on them.
// Any resemblance to real brands is unintended.

import type { AssignmentRole, CalendarType } from "../../src/generated/prisma/client";

type ProcessName = "CS" | "ACC" | "NDR" | "Retention";

export type SeedProcess = {
  name: ProcessName;
  calendarType: CalendarType;
  minStaffDefault?: number;
  /** Overrides of minStaffDefault for given weekdays (0 = Sunday). */
  weekdayRules?: { dayOfWeek: number; minStaff: number }[];
  /** Employee keys (see people.ts) and their role on this process. */
  staff: { employee: string; role?: AssignmentRole }[];
};

export type SeedBrand = { name: string; category: string; processes: SeedProcess[] };

const ALL = "ALL_365" as const;
const NO_HOL = "ALL_EXCEPT_HOLIDAYS" as const;
const WEEKDAYS = "OFF_SUN_AND_HOLIDAYS" as const;

/** Shorthand for a process staffed by one PRIMARY employee. */
const solo = (name: ProcessName, calendarType: CalendarType, employee: string): SeedProcess => ({
  name,
  calendarType,
  staff: [{ employee }],
});

// ── 16 single-employee brands (80%): one person owns every process ──
export const SINGLE_EMPLOYEE_BRANDS: SeedBrand[] = [
  {
    // Case 1: single-employee brand where everything runs ALL_365 (main conflict demo).
    // Case 10: Vikram (reliever) is the BACKUP on CS, so the backup recommender has data.
    name: "Chai Tales",
    category: "Tea & beverages",
    processes: [
      { name: "CS", calendarType: ALL, staff: [{ employee: "Rohan" }, { employee: "Vikram", role: "BACKUP" }] },
      solo("ACC", ALL, "Rohan"),
      solo("NDR", ALL, "Rohan"),
    ],
  },
  { name: "Desi Crunch", category: "Snacks", processes: [solo("CS", NO_HOL, "Priya"), solo("ACC", NO_HOL, "Priya")] },
  { name: "Kumkum Naturals", category: "Skincare", processes: [solo("CS", NO_HOL, "Karthik"), solo("Retention", WEEKDAYS, "Karthik")] },
  {
    name: "Loom & Weft",
    category: "Clothing",
    processes: [solo("CS", NO_HOL, "Sneha"), solo("ACC", NO_HOL, "Sneha"), solo("NDR", NO_HOL, "Sneha")],
  },
  { name: "BrewBean Coffee", category: "Coffee", processes: [solo("CS", ALL, "Meera"), solo("Retention", WEEKDAYS, "Meera")] },
  { name: "PixelPlug", category: "Electronics accessories", processes: [solo("CS", NO_HOL, "Aditya"), solo("NDR", NO_HOL, "Aditya")] },
  // Case 6: Kavya handles two small brands (Tulsi Leaf and Mitti Pots).
  { name: "Tulsi Leaf", category: "Herbal wellness", processes: [solo("CS", WEEKDAYS, "Kavya")] },
  { name: "Mitti Pots", category: "Home decor", processes: [solo("CS", WEEKDAYS, "Kavya")] },
  { name: "Saffron Spoon", category: "Spices", processes: [solo("CS", NO_HOL, "Nikhil"), solo("ACC", NO_HOL, "Nikhil")] },
  {
    name: "Zariya Ethnic",
    category: "Ethnic wear",
    processes: [solo("CS", NO_HOL, "Amit"), solo("ACC", NO_HOL, "Amit"), solo("Retention", WEEKDAYS, "Amit")],
  },
  { name: "SoleStride", category: "Footwear", processes: [solo("CS", ALL, "Ishita"), solo("NDR", NO_HOL, "Ishita")] },
  { name: "Aroma Aangan", category: "Candles & home fragrance", processes: [solo("CS", WEEKDAYS, "Rahul")] },
  { name: "FitFuel Bars", category: "Health snacks", processes: [solo("CS", NO_HOL, "Shreya"), solo("ACC", NO_HOL, "Shreya")] },
  { name: "SnugNest Baby", category: "Baby care", processes: [solo("CS", ALL, "Swati"), solo("Retention", WEEKDAYS, "Swati")] },
  { name: "Kalakriti Decor", category: "Home decor", processes: [solo("CS", NO_HOL, "Deepak"), solo("NDR", NO_HOL, "Deepak")] },
  {
    name: "GlowBerry Juices",
    category: "Cold-pressed juices",
    processes: [solo("CS", NO_HOL, "Nandini"), solo("ACC", NO_HOL, "Nandini"), solo("Retention", WEEKDAYS, "Nandini")],
  },
];

// ── 4 multi-employee brands ──
export const MULTI_EMPLOYEE_BRANDS: SeedBrand[] = [
  {
    // Case 3: three employees on three different processes.
    name: "UrbanThread",
    category: "Clothing",
    processes: [solo("CS", ALL, "Arjun"), solo("ACC", NO_HOL, "Divya"), solo("NDR", NO_HOL, "Harsh")],
  },
  {
    // Case 4: two employees (Pooja, Siddharth) share the same CS process.
    // Case 5: CS needs 2 staff on Saturdays and Sundays.
    name: "Glow Ritual",
    category: "Skincare",
    processes: [
      {
        name: "CS",
        calendarType: ALL,
        weekdayRules: [
          { dayOfWeek: 6, minStaff: 2 },
          { dayOfWeek: 0, minStaff: 2 },
        ],
        staff: [{ employee: "Pooja" }, { employee: "Siddharth" }],
      },
      solo("Retention", WEEKDAYS, "Ritika"),
    ],
  },
  {
    // Case 2: CS runs ALL_365 while ACC is OFF_SUN_AND_HOLIDAYS.
    name: "Voltix Gadgets",
    category: "Electronics",
    processes: [solo("CS", ALL, "Varun"), solo("ACC", WEEKDAYS, "Lakshmi")],
  },
  {
    name: "Nestora Home",
    category: "Home decor",
    processes: [solo("CS", NO_HOL, "Gaurav"), solo("NDR", WEEKDAYS, "Aisha")],
  },
];

export const BRANDS: SeedBrand[] = [...SINGLE_EMPLOYEE_BRANDS, ...MULTI_EMPLOYEE_BRANDS];
