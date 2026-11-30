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