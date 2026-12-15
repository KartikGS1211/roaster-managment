import { describe, expect, it } from "vitest";
import { format, parseISO } from "date-fns";

describe("test setup", () => {
  it("runs Vitest", () => {
    expect(1 + 1).toBe(2);
  });

  it("can use date-fns with date-only strings", () => {
    expect(format(parseISO("2026-01-31"), "yyyy-MM-dd")).toBe("2026-01-31");
  });
});
