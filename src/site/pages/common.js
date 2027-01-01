// Support for the fixed pages.
import { evaluateTemplate } from '../content.js';

export const formatDateBr = iso => iso.split('-').reverse().join('/');
export const list = s =>
  (s || '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);

export function organization(site) {
  return { '@type': 'Organization', name: site.cfg.name, url: site.abs('/'), logo: site.abs('/icon-512.png') };
}

/** Evaluates the {{ }} expressions of the front matter and body of a content/ file. */
export function evaluateContent(site, file, origin) {
  const box = site.context();
  const meta = {};
  for (const k of Object.keys(file.meta)) meta[k] = evaluateTemplate(file.meta[k], box, origin);
  return { meta, body: evaluateTemplate(file.body, box, origin) };
}
