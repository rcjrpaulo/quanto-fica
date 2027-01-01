import { readFileSync, readdirSync } from 'node:fs';

const readJson = url => JSON.parse(readFileSync(url, 'utf8'));
const folder = new URL('../data/tables/', import.meta.url);

/** The site's real tables. Use them only to check structure and coherence, never a provisional value. */
export const tables = {};
for (const file of readdirSync(folder)) {
  if (file.endsWith('.json')) tables[file.replace('.json', '')] = readJson(new URL(file, folder));
}
export const t26 = tables['2026'];
/** Frozen copy of the provisional 2027 table (2026-12-30): the hand-made calculations do not break when the January ordinance comes out. */
export const t27 = readJson(new URL('./fixtures/provisional-2027-table.json', import.meta.url));
