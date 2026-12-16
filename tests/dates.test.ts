import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDisplayDate,
  getDatesInMonth,
  getWeekday,
  getWeeksInMonth,
  isDateInRange,
  isSunday,
  isValidDateString,
  formatMonth,
} from "@/lib/dates";

describe("getDatesInMonth", () => {
  it("lists every day of a 31-day month in order", () => {
    const dates = getDatesInMonth("2027-01");
    expect(dates).toHaveLength(31);
    expect(dates[0]).toBe("2027-01-01");
    expect(dates[30]).toBe("2027-01-31");
  });

  it("handles 30-day months", () => {
    expect(getDatesInMonth("2026-04")).toHaveLength(30);
  });

  it("gives leap-year February 29 days", () => {
    expect(getDatesInMonth("2028-02")).toHaveLength(29);
    expect(getDatesInMonth("2028-02").at(-1)).toBe("2028-02-29");
    expect(getDatesInMonth("2000-02")).toHaveLength(29); // divisible by 400 → leap
  });

  it("gives non-leap February 28 days", () => {
    expect(getDatesInMonth("2027-02")).toHaveLength(28);
    expect(getDatesInMonth("1900-02")).toHaveLength(28); // divisible by 100, not 400 → not leap
  });

  it("rejects malformed months", () => {
    expect(() => getDatesInMonth("2027-13")).toThrow(/Invalid month/);
    expect(() => getDatesInMonth("2027-1")).toThrow(/Invalid month/);
    expect(() => getDatesInMonth("January")).toThrow(/Invalid month/);
  });
});

describe("getWeekday / isSunday", () => {
  it("uses 0 = Sunday … 6 = Saturday", () => {
    expect(getWeekday("2026-03-01")).toBe(0); // Sunday
    expect(getWeekday("2026-03-02")).toBe(1); // Monday
    expect(getWeekday("2026-03-07")).toBe(6); // Saturday
  });

  it("knows fixed reference dates", () => {
    expect(getWeekday("2027-01-26")).toBe(2); // Republic Day 2027 is a Tuesday
    expect(getWeekday("2028-02-29")).toBe(2); // leap day 2028 is a Tuesday
  });

  it("isSunday is true only on Sundays", () => {
    expect(isSunday("2026-03-01")).toBe(true);
    expect(isSunday("2026-03-02")).toBe(false);
  });

  it("rejects impossible dates instead of rolling them over", () => {
    expect(() => getWeekday("2027-02-29")).toThrow(/no such calendar day/);
    expect(() => getWeekday("2027-04-31")).toThrow(/no such calendar day/);
    expect(() => getWeekday("2027-1-5")).toThrow(/expected YYYY-MM-DD/);
  });
});

describe("getWeeksInMonth (Monday to Sunday)", () => {
  it("month starting on Sunday: first week is just that Sunday", () => {
    // March 2026 starts on Sunday the 1st and ends on Tuesday the 31st.
    const weeks = getWeeksInMonth("2026-03");
    expect(weeks[0]).toEqual(["2026-03-01"]);
    expect(weeks[1]).toEqual([
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
      "2026-03-08",
    ]);
    expect(weeks.at(-1)).toEqual(["2026-03-30", "2026-03-31"]);
    expect(weeks).toHaveLength(6);
  });

  it("month ending on Monday: last week is just that Monday", () => {
    // August 2026 starts on Saturday the 1st and ends on Monday the 31st.
    const weeks = getWeeksInMonth("2026-08");
    expect(weeks[0]).toEqual(["2026-08-01", "2026-08-02"]);
    expect(weeks.at(-1)).toEqual(["2026-08-31"]);
    expect(weeks).toHaveLength(6);
  });

  it("leap-year February", () => {
    // February 2028 starts on Tuesday the 1st and ends on Tuesday the 29th.
    const weeks = getWeeksInMonth("2028-02");
    expect(weeks[0]).toHaveLength(6); // Tue–Sun
    expect(weeks.at(-1)).toEqual(["2028-02-28", "2028-02-29"]);
    expect(weeks.flat()).toHaveLength(29);
  });

  it("a month that is exactly four full weeks", () => {
    // February 2027 starts on Monday the 1st and ends on Sunday the 28th.
    const weeks = getWeeksInMonth("2027-02");
    expect(weeks).toHaveLength(4);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("every week starts on Monday except possibly the first, and ends on Sunday except possibly the last", () => {
    for (const month of ["2026-01", "2026-03", "2026-08", "2027-01", "2028-02"]) {
      const weeks = getWeeksInMonth(month);
      weeks.slice(1).forEach((w) => expect(getWeekday(w[0])).toBe(1));
      weeks.slice(0, -1).forEach((w) => expect(getWeekday(w.at(-1)!)).toBe(0));
      expect(weeks.flat()).toEqual(getDatesInMonth(month));
    }
  });
});

describe("isDateInRange", () => {
  it("is inclusive on both ends", () => {
    expect(isDateInRange("2027-01-10", "2027-01-10", "2027-01-12")).toBe(true);
    expect(isDateInRange("2027-01-12", "2027-01-10", "2027-01-12")).toBe(true);
    expect(isDateInRange("2027-01-11", "2027-01-10", "2027-01-12")).toBe(true);
  });

  it("excludes dates just outside the range", () => {
    expect(isDateInRange("2027-01-09", "2027-01-10", "2027-01-12")).toBe(false);
    expect(isDateInRange("2027-01-13", "2027-01-10", "2027-01-12")).toBe(false);
  });

  it("works for a single-day range and across month/year boundaries", () => {
    expect(isDateInRange("2027-01-05", "2027-01-05", "2027-01-05")).toBe(true);
    expect(isDateInRange("2027-01-01", "2026-12-30", "2027-01-02")).toBe(true);
  });

  it("rejects a range whose start is after its end", () => {
    expect(() => isDateInRange("2027-01-10", "2027-01-12", "2027-01-10")).toThrow(/Invalid range/);
  });
});

describe("isValidDateString", () => {
  it("accepts real dates", () => {
    expect(isValidDateString("2027-01-31")).toBe(true);
    expect(isValidDateString("2028-02-29")).toBe(true);
  });

  it("rejects impossible or badly formatted dates", () => {
    for (const bad of ["2027-02-29", "2027-04-31", "2027-1-5", "27-01-05", "2027-01-05T00:00:00Z", ""]) {
      expect(isValidDateString(bad)).toBe(false);
    }
  });
});

describe("formatMonth", () => {
  it('formats as "Month YYYY" and rejects bad months', () => {
    expect(formatMonth("2027-01")).toBe("January 2027");
    expect(formatMonth("2026-12")).toBe("December 2026");
    expect(() => formatMonth("2027-13")).toThrow();
  });
});

describe("formatDisplayDate", () => {
  it('formats as "Ddd D Mmm"', () => {
    expect(formatDisplayDate("2025-12-14")).toBe("Sun 14 Dec");
    expect(formatDisplayDate("2025-12-06")).toBe("Sat 6 Dec");
    expect(formatDisplayDate("2028-02-29")).toBe("Tue 29 Feb");
  });

  it("rejects invalid dates", () => {
    expect(() => formatDisplayDate("2027-02-30")).toThrow();
  });
});

describe("addDays", () => {
  it("adds and subtracts days", () => {
    expect(addDays("2027-01-10", 1)).toBe("2027-01-11");
    expect(addDays("2027-01-10", -1)).toBe("2027-01-09");
    expect(addDays("2027-01-10", 0)).toBe("2027-01-10");
  });

  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); // leap year
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
  });

  it("is not affected by daylight-saving transitions", () => {
    // US/EU clocks change in March and October/November; date-only math must ignore that.
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(addDays("2026-10-24", 14)).toBe("2026-11-07");
    expect(addDays("2026-01-01", 365)).toBe("2027-01-01");
  });

  it("rejects fractional days", () => {
    expect(() => addDays("2027-01-10", 1.5)).toThrow(/whole number/);
  });
});
