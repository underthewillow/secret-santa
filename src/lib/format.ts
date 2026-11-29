/** "$50" for whole dollars, "$49.99" otherwise. */
export function formatBudget(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

/** Parses "YYYY-MM-DD" as a local calendar date (not UTC midnight). */
export function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole calendar days from `now` until `isoDate` (negative once it has passed). */
export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const target = parseLocalDate(isoDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function countdownLabel(isoDate: string, now: Date = new Date()): string {
  const days = daysUntil(isoDate, now);
  if (days > 1) return `${days} days to go`;
  if (days === 1) return 'Tomorrow!';
  if (days === 0) return 'Today!';
  return 'Hope it was merry!';
}

/** "Thursday, December 24" */
export function formatExchangeDate(isoDate: string): string {
  return parseLocalDate(isoDate).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}
