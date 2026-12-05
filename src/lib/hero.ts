import type { ContributionWeek } from "./github.ts";

/**
 * The hero's GitHub strip: `count` weeks ending at the current week, never the empty weeks after it. Early in the
 * year the missing weeks are null at the left, so the strip keeps its size.
 */
export function stripWeeks(weeks: ContributionWeek[], currentWeek: number, count = 18): (ContributionWeek | null)[] {
  const real = weeks.slice(Math.max(0, currentWeek + 1 - count), currentWeek + 1);
  return [...Array<null>(count - real.length).fill(null), ...real];
}
