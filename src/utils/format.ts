export type TemperatureUnit = 'c' | 'f';
export type TimeMode = 'location' | 'device';
export type WindSpeedUnit = 'ms' | 'kmh' | 'mph';

const toFahrenheit = (value: number) => (value * 9) / 5 + 32;

export const convertTemp = (value: number, unit: TemperatureUnit) =>
  unit === 'f' ? toFahrenheit(value) : value;

export const roundTemp = (value: number, unit: TemperatureUnit = 'c') =>
  `${Math.round(convertTemp(value, unit))}\u00b0`;

export const convertSpeed = (value: number, unit: WindSpeedUnit = 'ms'): number =>
  unit === 'kmh' ? value * 3.6 : unit === 'mph' ? value * 2.237 : value;

export const getWindSpeedLabel = (unit: WindSpeedUnit = 'ms'): string =>
  unit === 'ms' ? 'm/s' : unit === 'kmh' ? 'km/h' : 'mph';

export const formatSpeed = (value: number, unit: WindSpeedUnit = 'ms'): string =>
  `${convertSpeed(value, unit).toFixed(1)} ${getWindSpeedLabel(unit)}`;

const CARDINAL_DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export const formatWindDirection = (degrees: number): string => {
  const index = ((Math.round(degrees / 45) % 8) + 8) % 8;
  return `${Math.round(degrees)}\u00b0 ${CARDINAL_DIRECTIONS[index]}`;
};

export const formatUvIndex = (value: number | null): string =>
  value == null ? 'n/a' : `${Math.round(value)}`;

export const getUvLevel = (value: number): { label: string } => {
  if (value <= 2) return { label: 'Low' };
  if (value <= 5) return { label: 'Moderate' };
  if (value <= 7) return { label: 'High' };
  if (value <= 10) return { label: 'Very High' };
  return { label: 'Extreme' };
};

// Cached Intl.DateTimeFormat instances to avoid expensive per-row instantiation
const tzOffsetFormatters = new Map<string, Intl.DateTimeFormat>();
const tzTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const tzNameFormatters = new Map<string, Intl.DateTimeFormat>();

const deviceTimeFormatter = new Intl.DateTimeFormat('en', {
  hour: 'numeric',
  minute: '2-digit',
});

const dayFormatter = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

const getTzOffsetFormatter = (timeZone: string) => {
  let formatter = tzOffsetFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    tzOffsetFormatters.set(timeZone, formatter);
  }
  return formatter;
};

const getTzTimeFormatter = (timeZone: string) => {
  let formatter = tzTimeFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
    });
    tzTimeFormatters.set(timeZone, formatter);
  }
  return formatter;
};

export const getTimeZoneLabel = (timezone: string | undefined, timeMode: TimeMode): string => {
  const resolvedTimeZone = timeMode === 'device' ? undefined : timezone;

  if (!resolvedTimeZone && timeMode !== 'device') {
    return '';
  }

  const key = resolvedTimeZone ?? '__device__';
  let formatter = tzNameFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en', {
      timeZone: resolvedTimeZone,
      timeZoneName: 'short',
    });
    tzNameFormatters.set(key, formatter);
  }

  const formatted = formatter.format(new Date());
  return formatted.split(' ').pop() ?? '';
};

const formatLocalIsoTime = (dateTime: string) => {
  const [, time = '00:00'] = dateTime.split('T');
  const [hourText = '0', minute = '00'] = time.split(':');
  const hour = Number(hourText);
  const period = hour >= 12 ? 'PM' : 'AM';
  const twelveHour = hour % 12 || 12;

  return `${twelveHour}:${minute.padStart(2, '0')} ${period}`;
};

const parseIsoLocalDateTime = (dateTime: string) => {
  const [datePart, timePart = '00:00'] = dateTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hourText = '0', minuteText = '0', secondText = '0'] = timePart.split(':');

  return {
    year,
    month,
    day,
    hour: Number(hourText),
    minute: Number(minuteText),
    second: Number(secondText),
  };
};

const getTimeZoneOffset = (timeZone: string, date: Date) => {
  const parts = getTzOffsetFormatter(timeZone).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const utcTime = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );

  return (utcTime - date.getTime()) / 60000;
};

const getUtcDateFromZoneTime = (dateTime: string, timeZone: string) => {
  const { year, month, day, hour, minute, second } = parseIsoLocalDateTime(dateTime);
  const localMillis = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMinutes = getTimeZoneOffset(timeZone, new Date(localMillis));

  return new Date(localMillis - offsetMinutes * 60000);
};

const hasExplicitTimeZone = (dateTime: string) => /(?:Z|[+-]\d{2}:\d{2})$/i.test(dateTime);

const formatTimeWithMode = (dateTime: string, timeZone: string | undefined, mode: TimeMode) => {
  if (mode === 'device' && timeZone) {
    const utcDate = hasExplicitTimeZone(dateTime)
      ? new Date(dateTime)
      : getUtcDateFromZoneTime(dateTime, timeZone);
    return deviceTimeFormatter.format(utcDate);
  }

  if (timeZone && hasExplicitTimeZone(dateTime)) {
    return getTzTimeFormatter(timeZone).format(new Date(dateTime));
  }

  return formatLocalIsoTime(dateTime);
};

export const formatTime = (
  dateTime: string,
  options?: { timeZone?: string; mode?: TimeMode },
) => formatTimeWithMode(dateTime, options?.timeZone, options?.mode ?? 'location');

export const formatDay = (date: string) =>
  dayFormatter.format(new Date(`${date}T12:00:00`));

export const formatHour = (
  dateTime: string,
  options?: { timeZone?: string; mode?: TimeMode },
) => formatTimeWithMode(dateTime, options?.timeZone, options?.mode ?? 'location').replace(':00', '');

export const titleCase = (value: string) =>
  value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
