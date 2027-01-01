// Reading of the content files (content/**.html): "key: value" front matter, HTML body
// and {{ ... }} expressions calculated by the same modules as the calculators.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Separates the front matter (between --- lines) from the body. */
export function parseContent(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 1 || line.trim().startsWith('#')) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2] };
}

/**
 * Evaluates the text: {{! code }} runs (use the v object to store values) and {{ expression }} prints.
 * The context brings the calculation functions, the current table (t), T(year), brl(), pct() etc.
 */
export function evaluateTemplate(text, context, origin = '') {
  return text.replace(/\{\{(!?)([\s\S]*?)\}\}/g, (_, exec, code) => {
    try {
      if (exec) {
        // eslint-disable-next-line no-new-func -- only in the build, with text from the repository itself
        new Function('ctx', `with (ctx) { ${code} }`)(context);
        return '';
      }
      // eslint-disable-next-line no-new-func -- same as above
      const value = new Function('ctx', `with (ctx) { return (${code}); }`)(context);
      if (value === undefined || value === null || (typeof value === 'number' && Number.isNaN(value)))
        throw new Error('empty result');
      return String(value);
    } catch (e) {
      throw new Error(`Error in the expression {{${code.trim()}}} in ${origin}: ${e.message}`, { cause: e });
    }
  });
}

export function stripTags(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extracts the questions (h3) and answers from <section class="faq">. */
export function extractFaq(html) {
  const sec = /<section class="faq"[^>]*>([\s\S]*?)<\/section>/.exec(html);
  if (!sec) return [];
  const parts = sec[1].split(/<h3[^>]*>/).slice(1);
  return parts
    .map(p => {
      const i = p.indexOf('</h3>');
      return { question: stripTags(p.slice(0, i)), answer: stripTags(p.slice(i + 5)) };
    })
    .filter(x => x.question && x.answer);
}

export function countWords(html) {
  const txt = stripTags(html.replace(/<script[\s\S]*?<\/script>/g, ' '));
  return txt ? txt.split(' ').length : 0;
}

/** Reads all the .html files of a content folder. */
export function readFolder(folder) {
  return readdirSync(folder)
    .filter(a => a.endsWith('.html'))
    .sort()
    .map(a => ({
      slug: a.replace(/\.html$/, ''),
      file: join(folder, a),
      ...parseContent(readFileSync(join(folder, a), 'utf8')),
    }));
}
