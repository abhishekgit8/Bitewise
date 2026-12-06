/**
 * Date helpers.
 *
 * All "day" boundaries use UTC. The database stores `@db.Date` columns at UTC
 * midnight, so using UTC everywhere keeps the API, the pages and Prisma in
 * agreement without a timezone dependency on the server (Vercel runs in UTC).
 * Users near a UTC boundary may see a day flip a few hours early; this is a
 * deliberate simplification documented in the README.
 */

export function startOfUtcDay(date: Date = new Date()): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/** `YYYY-MM-DD` for chart buckets and API payloads. */
export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Oldest → newest `YYYY-MM-DD` keys for the last `count` days (today last). */
export function lastDayKeys(count: number, from: Date = new Date()): string[] {
  const today = startOfUtcDay(from);
  return Array.from({ length: count }, (_, index) =>
    dateKey(addUtcDays(today, index - (count - 1))),
  );
}
