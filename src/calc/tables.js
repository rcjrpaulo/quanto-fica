// Choice of the year's table. The tables themselves live in data/tables/<year>.json.

/** Available years, in ascending order. */
export function availableYears(tables) {
  return Object.keys(tables)
    .map(Number)
    .sort((a, b) => a - b);
}

/**
 * Current year for a "YYYY-MM-DD" date: the year of the date, if there is a table; otherwise the closest one
 * (the most recent earlier year, or the first one available).
 */
export function currentYear(tables, today) {
  const years = availableYears(tables);
  const year = Number(String(today).slice(0, 4));
  if (years.includes(year)) return year;
  const earlier = years.filter(a => a < year);
  return earlier.length ? earlier[earlier.length - 1] : years[0];
}

/** Returns the table of the requested year or, if it does not exist, the current one. */
export function tableForYear(tables, year, today) {
  return tables[String(year)] || tables[String(currentYear(tables, today))];
}

/** Provisional sections of a table among the ones the calculator uses. */
export function provisionalSections(t, sections) {
  const list = [];
  for (const s of sections || []) {
    const sec = t[s];
    if (sec && sec.provisional) list.push({ section: s, note: sec.provisionalNote || '' });
  }
  return list;
}

/**
 * Work week, divisor and DSR rule in force on a date. The year's table holds the value that applies to most of
 * the year and, if there is one, a dated transition (e.g. the shorter work week in mid-December).
 */
export function currentWorkHours(t, today) {
  const tr = t.labor;
  const base = { weeklyHours: tr.weeklyHours, monthlyDivisor: tr.monthlyDivisor, dsrMethod: tr.dsrMethod };
  const x = tr.transition;
  if (x && today && String(today) >= x.effectiveFrom) {
    return { weeklyHours: x.weeklyHours, monthlyDivisor: x.monthlyDivisor, dsrMethod: x.dsrMethod || tr.dsrMethod };
  }
  return base;
}
