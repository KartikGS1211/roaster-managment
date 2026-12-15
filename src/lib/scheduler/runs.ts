// Consecutive-working-day arithmetic used when choosing weekly offs.
// `off[i]` is true when the employee is not working on day i.

/** Number of working days immediately before day i. */
export function runBefore(off: boolean[], i: number): number {
  let n = 0;
  for (let j = i - 1; j >= 0 && !off[j]; j--) n++;
  return n;
}

/** Longest stretch of working days in the month. */
export function longestRun(off: boolean[]): number {
  let best = 0;
  let current = 0;
  for (const isOff of off) {
    current = isOff ? 0 : current + 1;
    best = Math.max(best, current);
  }
  return best;
}

/**
 * Looks ahead: after a tentative weekly off, can the employee's remaining weekly offs still keep
 * every working stretch within `limit`? Remaining offs are placed as LATE as the limit allows
 * (latest placement keeps the most room for the following weeks).
 *
 * Returns how many days the longest stretch would exceed the limit (0 = fine).
 */
export function overflowAfter(
  off: boolean[],
  blocked: (i: number) => boolean,
  remaining: { week: number[]; count: number }[],
  limit: number,
): number {
  const sim = [...off];
  for (const { week, count } of remaining) {
    for (let k = 0; k < count; k++) {
      const free = week.filter((i) => !sim[i] && !blocked(i));
      if (free.length === 0) break;
      const withinLimit = free.filter((i) => runBefore(sim, i) <= limit);
      // Latest day that keeps the stretch within the limit; otherwise the earliest day, to cut the stretch short.
      const pick = withinLimit.length > 0 ? withinLimit[withinLimit.length - 1] : free[0];
      sim[pick] = true;
    }
  }
  return Math.max(0, longestRun(sim) - limit);
}
