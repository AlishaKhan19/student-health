export const DAY_MS = 86_400_000;

/**
 * Date helpers.
 *
 * The browser sends its timezone offset in minutes (Date.getTimezoneOffset()),
 * so "today" and day grouping match the student's local day rather than the
 * server's timezone. The offset is minutes to add to local time to get UTC
 * (negative east of Greenwich), e.g. UTC+2 => -120.
 */
export function localDateKey(input: string | Date, tzOffset: number): string {
  const ms = (input instanceof Date ? input.getTime() : Date.parse(input)) - tzOffset * 60_000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function parseDateKey(key: string): number {
  return Date.parse(`${key}T00:00:00.000Z`);
}

export function localDayStart(dateKey: string, tzOffset: number): Date {
  return new Date(parseDateKey(dateKey) + tzOffset * 60_000);
}

export function addDaysKey(key: string, days: number): string {
  return new Date(parseDateKey(key) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetweenKeys(from: string, to: string): number {
  return Math.round((parseDateKey(to) - parseDateKey(from)) / DAY_MS);
}

export function todayKey(tzOffset: number): string {
  return localDateKey(new Date(), tzOffset);
}

export function dayBounds(dateKey: string, tzOffset: number): { start: Date; end: Date } {
  const start = localDayStart(dateKey, tzOffset);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

export function lastNDays(days: number, tzOffset: number): {
  startKey: string;
  endKey: string;
  start: Date;
  end: Date;
} {
  const endKey = todayKey(tzOffset);
  const startKey = addDaysKey(endKey, -(days - 1));
  return {
    startKey,
    endKey,
    start: localDayStart(startKey, tzOffset),
    end: new Date(localDayStart(endKey, tzOffset).getTime() + DAY_MS),
  };
}

/** Monday-based start of week. */
export function startOfWeekKey(key: string): string {
  const day = new Date(parseDateKey(key)).getUTCDay(); // 0 = Sunday
  const diff = (day + 6) % 7; // Monday => 0
  return addDaysKey(key, -diff);
}

export function listDateKeys(startKey: string, endKey: string): string[] {
  const keys: string[] = [];
  const total = daysBetweenKeys(startKey, endKey);
  for (let i = 0; i <= total; i += 1) keys.push(addDaysKey(startKey, i));
  return keys;
}
