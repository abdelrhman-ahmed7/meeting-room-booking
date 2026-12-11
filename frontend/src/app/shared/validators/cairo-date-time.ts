const cairoZone = 'Africa/Cairo';

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: cairoZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: cairoZone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

const offsetFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: cairoZone,
  timeZoneName: 'shortOffset'
});

function cairoParts(date: Date): Record<string, string> {
  return Object.fromEntries(
    dateTimeFormatter.formatToParts(date).map((part) => [part.type, part.value])
  );
}

function cairoOffsetMinutes(date: Date): number {
  const offset = offsetFormatter.formatToParts(date).find((part) => part.type === 'timeZoneName');
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(offset?.value ?? '');
  if (!match) {
    throw new Error('The browser cannot resolve the Africa/Cairo UTC offset.');
  }

  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '+' ? minutes : -minutes;
}

export function cairoToday(now: Date = new Date()): string {
  const parts = cairoParts(now);
  return `${parts['year']}-${parts['month']}-${parts['day']}`;
}

export function cairoTime(utcTimestamp: string): string {
  return timeFormatter.format(new Date(utcTimestamp));
}

export function shiftCairoDate(date: string, days: number): string {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function cairoLocalToUtc(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }

  const wallTime = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(wallTime)) {
    return null;
  }

  let utcTime = wallTime - cairoOffsetMinutes(new Date(wallTime)) * 60_000;
  utcTime = wallTime - cairoOffsetMinutes(new Date(utcTime)) * 60_000;

  const parts = cairoParts(new Date(utcTime));
  if (`${parts['year']}-${parts['month']}-${parts['day']}` !== date ||
      `${parts['hour']}:${parts['minute']}` !== time) {
    return null;
  }

  return new Date(utcTime).toISOString();
}
