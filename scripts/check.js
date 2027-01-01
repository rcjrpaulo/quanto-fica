// Checks the site generated in dist/: internal links, basic SEO and the security rules of every page.
// Usage: npm run check (after npm run build). Exits with an error if it finds any problem.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, process.env.QF_DIST || 'dist');
const cfg = JSON.parse(readFileSync(join(root, process.env.QF_CONFIG || 'site.config.json'), 'utf8'));
const base = cfg.basePath || '';
const origin = new URL(cfg.baseUrl).origin;
const hasThirdParties = !!(cfg.adsenseClient || cfg.ga4Id);

if (!existsSync(dist)) {
  console.error('The folder of the generated site was not found. Run "npm run build" first.');
  process.exit(1);
}

function list(folder) {
  const output = [];
  for (const name of readdirSync(folder)) {
    const p = join(folder, name);
    if (statSync(p).isDirectory()) output.push(...list(p));
    else output.push(p);
  }
  return output;
}

const files = list(dist);
const htmls = files.filter(a => a.endsWith('.html'));
const errors = [];
const error = (file, msg) => errors.push(`${file.replace(dist, '')}: ${msg}`);
const ids = new Map(); // file -> Set of ids (to check anchors)
const idsOf = file => {
  if (!ids.has(file))
    ids.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  return ids.get(file);
};
const unescapeHtml = s =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

/** Resolves an internal path (already without the basePath) to a file in dist. */
function resolveInternalTarget(path) {
  let p = join(dist, decodeURIComponent(path));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  return existsSync(p) && statSync(p).isFile() ? p : null;
}

let links = 0;
let externalLinks = 0;
const titles = new Map();
const descriptions = new Map();
let indexable = 0;

for (const file of htmls) {
  const html = readFileSync(file, 'utf8');
  const rel = file.replace(dist, '');
  const redirect = /http-equiv="refresh"/.test(html);
  const noindex = /<meta name="robots" content="noindex/.test(html);

  // ----- security -----
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  if (!csp) error(file, 'no Content-Security-Policy');
  else {
    const c = unescapeHtml(csp[1]);
    for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"])
      if (!c.includes(d)) error(file, `CSP without ${d}`);
    const script = /script-src ([^;]+)/.exec(c);
    if (!script || /unsafe-inline|unsafe-eval/.test(script[1]))
      error(file, 'script-src missing or with unsafe-inline/unsafe-eval');
    if (!hasThirdParties && /https?:/.test(c))
      error(file, 'CSP mentions an external domain without AdSense/GA4 configured');
  }
  if (!/<meta name="referrer" content="strict-origin-when-cross-origin">/.test(html)) error(file, 'no referrer meta');
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    const a = m[1];
    if (/type="application\/ld\+json"/.test(a)) continue;
    const src = /\ssrc="([^"]+)"/.exec(a);
    if (!src) error(file, 'inline script (only JSON-LD may be inside the page)');
    else if (!src[1].startsWith(base + '/')) error(file, `script from outside the site: ${src[1]}`);
  }
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch {
      error(file, 'invalid JSON-LD');
    }
  }
  const withoutLd = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  if (/<[^>]+\son[a-z]+\s*=/i.test(withoutLd)) error(file, 'inline event attribute (onclick, onerror...)');
  if (/<[^>]+\sstyle\s*=/i.test(withoutLd)) error(file, 'inline style attribute (the CSP blocks it)');
  if (/<style\b/i.test(withoutLd)) error(file, 'inline <style> block');
  if (/(href|src|action)\s*=\s*"\s*(javascript|data|vbscript):/i.test(withoutLd))
    error(file, 'javascript:/data: address in a link or resource');
  for (const m of withoutLd.matchAll(
    /<(?:img|iframe|link|source|video|audio|embed|object)\b[^>]*?\s(?:src|href)="([^"]+)"[^>]*>/g
  )) {
    const tag = m[0];
    const u = unescapeHtml(m[1]);
    if (/^<link\b/.test(tag) && /rel="canonical"/.test(tag)) continue;
    if (/^https?:|^\/\//.test(u)) error(file, `resource loaded from outside the site: ${u}`);
  }
  if (/<iframe|<object|<embed/i.test(withoutLd)) error(file, 'iframe/object/embed in the page');

  // ----- SEO -----
  if (!redirect) {
    if (!/<html lang="pt-BR"/.test(html)) error(file, 'no lang="pt-BR"');
    const t = /<title>([^<]*)<\/title>/.exec(html);
    const d = /<meta name="description" content="([^"]*)">/.exec(html);
    const can = /<link rel="canonical" href="([^"]+)">/.exec(html);
    if (!t || !t[1].trim()) error(file, 'no <title>');
    if (!d || !d[1].trim()) error(file, 'no description');
    if (!can) error(file, 'no canonical');
    else if (!can[1].startsWith(cfg.baseUrl.replace(/\/$/, ''))) error(file, `canonical outside baseUrl: ${can[1]}`);
    if (!/<meta property="og:image"/.test(html) || !/<meta name="twitter:card"/.test(html))
      error(file, 'no Open Graph/Twitter Card');
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) error(file, 'must have exactly one <h1>');
    if (!noindex && t && d) {
      indexable++;
      if (titles.has(t[1])) error(file, `repeated title (also in ${titles.get(t[1])})`);
      else titles.set(t[1], rel);
      if (descriptions.has(d[1])) error(file, `repeated description (also in ${descriptions.get(d[1])})`);
      else descriptions.set(d[1], rel);
      if (d[1].length > 320) error(file, `description too long (${d[1].length})`);
    }
  }

  // ----- links -----
  for (const m of withoutLd.matchAll(/<a\b([^>]*?)\shref="([^"]*)"([^>]*)>/g)) {
    const attrs = m[1] + ' ' + m[3];
    const href = unescapeHtml(m[2]);
    if (href.startsWith('mailto:')) continue;
    if (/^https?:\/\//.test(href) && !href.startsWith(origin + base + '/')) {
      externalLinks++;
      if (!href.startsWith('https://')) error(file, `external link without https: ${href}`);
      const r = /rel="([^"]*)"/.exec(attrs);
      if (!r || !/noopener/.test(r[1]) || !/noreferrer/.test(r[1]))
        error(file, `external link without rel="noopener noreferrer": ${href}`);
      continue;
    }
    links++;
    let path = href.startsWith(origin) ? href.slice(origin.length) : href;
    let anchor = '';
    const ih = path.indexOf('#');
    if (ih >= 0) {
      anchor = path.slice(ih + 1);
      path = path.slice(0, ih);
    }
    path = path.split('?')[0];
    let target = file;
    if (path) {
      if (!path.startsWith(base + '/')) {
        error(file, `internal link that ignores the basePath: ${href}`);
        continue;
      }
      target = resolveInternalTarget(path.slice(base.length));
      if (!target) {
        error(file, `broken link: ${href}`);
        continue;
      }
    }
    if (anchor && !idsOf(target).has(anchor)) error(file, `anchor does not exist: ${href}`);
  }
  for (const m of html.matchAll(/<(?:link|script|img)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    const u = unescapeHtml(m[1]).split('?')[0];
    if (/^https?:/.test(u)) continue; // canonical and the like were already checked
    if (!u.startsWith(base + '/')) error(file, `resource that ignores the basePath: ${u}`);
    else if (!resolveInternalTarget(u.slice(base.length))) error(file, `resource does not exist: ${u}`);
  }
  if (redirect) {
    const r = /http-equiv="refresh" content="0; url=([^"]+)"/.exec(html);
    if (!r || !r[1].startsWith(base + '/') || !resolveInternalTarget(r[1].slice(base.length)))
      error(file, 'redirect to a missing or external page');
  }
}

// ----- site files -----
for (const required of [
  'index.html',
  '404.html',
  'sitemap.xml',
  'robots.txt',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.png',
  'og.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  '_headers',
  '.nojekyll',
  'assets/app.js',
  'assets/site.css',
]) {
  if (!existsSync(join(dist, required))) errors.push(`missing file ${required}`);
}
if (cfg.contactEmail && !existsSync(join(dist, '.well-known/security.txt')))
  errors.push('missing .well-known/security.txt');
const sitemap = existsSync(join(dist, 'sitemap.xml')) ? readFileSync(join(dist, 'sitemap.xml'), 'utf8') : '';
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
for (const loc of locs) {
  const withoutBase = loc.replace(cfg.baseUrl.replace(/\/$/, ''), '');
  if (withoutBase === loc || !resolveInternalTarget(withoutBase))
    errors.push(`sitemap points to a missing page: ${loc}`);
}
if (existsSync(join(dist, 'manifest.webmanifest'))) {
  const man = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
  if (man.start_url !== base + '/') errors.push('manifest: start_url ignores the basePath');
  for (const i of man.icons)
    if (!resolveInternalTarget(i.src.slice(base.length))) errors.push(`manifest: icon does not exist: ${i.src}`);
}
// the site's JavaScript and CSS may not fetch anything outside it (the Google addresses are only used after consent)
const css = existsSync(join(dist, 'assets/site.css')) ? readFileSync(join(dist, 'assets/site.css'), 'utf8') : '';
if (/@import|url\(\s*['"]?(https?:)?\/\//.test(css)) errors.push('site.css loads an external resource');
const js = existsSync(join(dist, 'assets/app.js')) ? readFileSync(join(dist, 'assets/app.js'), 'utf8') : '';
const hostsInJs = new Set([...js.matchAll(/['"`](https?:\/\/[^/'"`\s]+)/g)].map(m => m[1]));
for (const h of hostsInJs) {
  const allowed =
    [
      'https://www.googletagmanager.com',
      'https://pagead2.googlesyndication.com',
      'https://schema.org',
      'http://localhost',
    ].includes(h) ||
    h.startsWith('https://www.planalto.gov.br') ||
    /\.gov\.br$/.test(h) ||
    /^https:\/\/(www\.)?(in\.gov\.br|lex\.com\.br)/.test(h);
  if (!allowed) errors.push(`app.js mentions an unexpected external address: ${h}`);
}
// no machine path, personal e-mail or secret inside the published site
for (const file of files.filter(a => /\.(html|js|css|json|txt|xml|webmanifest)$/.test(a) || a.endsWith('_headers'))) {
  const txt = readFileSync(file, 'utf8');
  if (
    /\/Users\/|\/home\/[a-z]|C:\\\\Users|BEGIN (RSA |OPENSSH )?PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}/.test(
      txt
    )
  )
    error(file, 'machine path or secret in the published file');
  if (/@gmail\.com|@hotmail\.com|@outlook\.com/.test(txt) && !(cfg.contactEmail && txt.includes(cfg.contactEmail)))
    error(file, 'personal e-mail in the published file');
}

console.log(
  `${htmls.length} HTML files · ${indexable} indexable pages with unique title and description · ${locs.length} URLs in the sitemap`
);
console.log(`${links} internal links and ${externalLinks} external links checked`);
if (errors.length) {
  console.error(`\n${errors.length} problem(s):`);
  for (const e of errors.slice(0, 60)) console.error(' - ' + e);
  if (errors.length > 60) console.error(` ... and ${errors.length - 60} more`);
  process.exit(1);
}
console.log('All good: no broken link, CSP on every page, no inline script, no third-party resource.');
