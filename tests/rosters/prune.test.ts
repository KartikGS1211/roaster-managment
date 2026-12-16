import { describe, expect, it } from "vitest";
import { draftsToPrune, type RosterVersion } from "@/lib/rosters/prune";

const r = (month: string, version: number, status: RosterVersion["status"] = "DRAFT"): RosterVersion => ({
  id: `${month}-v${version}`,
  month,
  version,
  status,
});
const ids = (list: RosterVersion[]) => draftsToPrune(list).map((x) => x.id);

describe("draftsToPrune", () => {
  it("keeps the newest draft of each month and returns the older ones", () => {
    expect(ids([r("2027-01", 3), r("2027-01", 1), r("2027-01", 2)])).toEqual(["2027-01-v1", "2027-01-v2"]);
  });

  it("never returns a published roster", () => {
    expect(ids([r("2027-01", 1, "PUBLISHED"), r("2027-01", 2), r("2027-01", 3)])).toEqual(["2027-01-v2"]);
    // A published version newer than every draft does not count as "the latest draft".
    expect(ids([r("2027-01", 1), r("2027-01", 2), r("2027-01", 3, "PUBLISHED")])).toEqual(["2027-01-v1"]);
  });

  it("keeps a month's only draft, and handles months separately", () => {
    expect(ids([r("2027-01", 4), r("2027-02", 1), r("2027-02", 2), r("2026-12", 1, "PUBLISHED")])).toEqual(["2027-02-v1"]);
  });

  it("returns nothing for an empty list or a list without drafts", () => {
    expect(ids([])).toEqual([]);
    expect(ids([r("2027-01", 1, "PUBLISHED"), r("2027-01", 2, "PUBLISHED")])).toEqual([]);
  });
});
