// Dates always in UTC so as not to depend on the time zone of whoever runs this.

/** "2026-03-10" -> Date (UTC). Returns null if invalid. */
export function parseDate(text) {
  if (text instanceof Date) return text;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text ?? '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}

export function iso(d) {
  return d.toISOString().slice(0, 10);
}

export function formatDate(d) {
  const x = parseDate(d);
  if (!x) return '';
  const [a, m, day] = iso(x).split('-');
  return `${day}/${m}/${a}`;
}

export function daysInMonth(year, month /* 0-11 */) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function addDays(d, n) {
  return new Date(d.getTime() + n * 86400000);
}

/** Adds months keeping the day (or the last day of the month, if the day does not exist). */
export function addMonths(d, n) {
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + n;
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  const day = Math.min(d.getUTCDate(), daysInMonth(targetYear, targetMonth));
  return new Date(Date.UTC(targetYear, targetMonth, day));
}

/** Calendar days between two dates (b - a). */
export function daysBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/** Full years between a and b (the anniversary counts on the day itself). */
export function fullYears(a, b) {
  let years = b.getUTCFullYear() - a.getUTCFullYear();
  if (addMonths(a, years * 12) > b) years--;
  return Math.max(0, years);
}

/** Full months between a and b. */
export function fullMonths(a, b) {
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (addMonths(a, m) > b) m--;
  return Math.max(0, m);
}

export function isLastDayOfMonth(d) {
  return d.getUTCDate() === daysInMonth(d.getUTCFullYear(), d.getUTCMonth());
}

/** Today's date in the Brasília time zone, as "YYYY-MM-DD". Accepts a forced date (tests/build). */
export function todayInBrazil(forced) {
  if (forced) return forced;
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return p;
}
