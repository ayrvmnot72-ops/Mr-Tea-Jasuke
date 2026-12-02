const JAKARTA_TIMEZONE = 'Asia/Jakarta';

export function getJakartaDateString(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function getJakartaDateOnly(date = new Date()) {
  const dateStr = getJakartaDateString(date);
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export function getJakartaDayRange(dateStr) {
  const start = new Date(`${dateStr}T00:00:00.000+07:00`);
  const end = new Date(`${dateStr}T23:59:59.999+07:00`);
  return { start, end };
}