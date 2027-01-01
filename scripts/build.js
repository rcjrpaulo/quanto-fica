// Generates the static site in dist/. Usage: npm run build
// Optional variables: QF_TODAY=YYYY-MM-DD (simulates the date, useful to see the turn of the year).
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import * as calc from '../src/calc/index.js';
import * as render from '../src/ui/render.js';
import { CALCULATORS } from '../src/ui/calculators.js';
import { bundleModules, MODULES } from './_bundler.js';
import { createSite, LOGO } from '../src/site/layout.js';
import { readFolder } from '../src/site/content.js';
import {
  homePage,
  calculatorIndexPage,
  calculatorPage,
  guidePages,
  institutionalPages,
  tablesPage,
} from '../src/site/pages.js';
import { programmaticPages, calculatorExtras } from '../src/site/programmatic.js';
import { validateConfig, headersFile, securityTxt } from '../src/site/security.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.QF_DIST ? join(root, process.env.QF_DIST) : join(root, 'dist');
if (!dist.startsWith(root + '/dist'))
  throw new Error('QF_DIST must be a folder of the project whose name starts with "dist"');
const read = p => readFileSync(join(root, p), 'utf8');

// ----- configuration and tables -----
// QF_CONFIG swaps the configuration file (used by the e2e to test the privacy notice with fake IDs)
const cfg = JSON.parse(read(process.env.QF_CONFIG || 'site.config.json'));
const configWarnings = validateConfig(cfg);
const tables = {};
for (const file of readdirSync(join(root, 'data/tables'))) {
  if (file.endsWith('.json')) tables[file.replace('.json', '')] = JSON.parse(read('data/tables/' + file));
}
const today = calc.todayInBrazil(process.env.QF_TODAY);
const year = calc.currentYear(tables, today);
const t = tables[year];
const ctx = { today, year, t, tables, years: calc.availableYears(tables), workHours: calc.currentWorkHours(t, today) };

/** Browser JavaScript: all the modules in a single file. */
export function buildBundle(modules = MODULES, readModule = m => read('src/' + m)) {
  return bundleModules({ name: cfg.name, tables, modules, readModule });
}

/** Every calculator needs its text in content/calculators. */
export function checkContent(contents) {
  for (const slug of Object.keys(CALCULATORS))
    if (!contents[slug]) throw new Error(`Missing file content/calculators/${slug}.html`);
}

/** Two pages cannot compete for the same address. */
export function checkPaths(pages) {
  const seen = new Set();
  for (const p of pages) {
    if (seen.has(p.path)) throw new Error('Repeated path: ' + p.path);
    seen.add(p.path);
  }
}

/** Copies the ready-made images and returns a warning for each required image that is missing. */
export function copyImages(folder, target) {
  if (existsSync(folder)) for (const file of readdirSync(folder)) copyFileSync(join(folder, file), join(target, file));
  return ['og.png', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']
    .filter(file => !existsSync(join(target, file)))
    .map(file => `WARNING: src/assets/${file} is missing (run "npm run og" to generate it).`);
}

export function shortTextWarnings(pages) {
  const thinPages = pages.filter(p => p.words !== undefined && p.words < 250);
  return thinPages.length
    ? [
        `WARNING: ${thinPages.length} page(s) with fewer than 250 words of text: ${thinPages
          .slice(0, 5)
          .map(p => p.path)
          .join(', ')}`,
      ]
    : [];
}

const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 10);

/** Bundles and writes the JavaScript and the CSS. Returns the texts, for the address hashes and the report. */
function writeAssets() {
  const js = buildBundle();
  const css = read('src/css/site.css')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\n\s*\n/g, '\n');
  writeFileSync(join(dist, 'assets/app.js'), js);
  writeFileSync(join(dist, 'assets/site.css'), css);

  return { js, css };
}

/** Context available in the {{ }} expressions of the content files. */
function templateContext(site) {
  return {
    ...calc,
    ...render,
    t,
    T: a => tables[a],
    year,
    today,
    years: ctx.years,
    workHours: ctx.workHours,
    cfg,
    site,
    v: {},
    link: p => site.url(p),
  };
}

function buildPages(site) {
  const rawGuides = readFolder(join(root, 'content/guides'));
  const { pages: guidePageList, rendered: guides } = guidePages(site, rawGuides);
  const contents = Object.fromEntries(readFolder(join(root, 'content/calculators')).map(c => [c.slug, c]));

  const pages = [];
  pages.push(homePage(site, guides));
  pages.push(calculatorIndexPage(site));
  checkContent(contents);
  for (const slug of Object.keys(CALCULATORS)) {
    pages.push(calculatorPage(site, slug, contents[slug], calculatorExtras(site, slug), guides));
  }
  pages.push(...guidePageList);
  pages.push(...institutionalPages(site, readFolder(join(root, 'content/pages'))));
  pages.push(tablesPage(site));
  pages.push(...programmaticPages(site));

  checkPaths(pages);
  return pages;
}

function writePages(site, pages) {
  for (const p of pages) {
    const folder = join(dist, p.path);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'index.html'), p.html);
  }

  // 404
  writeFileSync(
    join(dist, '404.html'),
    site.page({
      path: '/404.html',
      title: 'Página não encontrada',
      description: 'Esta página não existe ou mudou de endereço.',
      noindex: true,
      body: `<div class="intro"><h1>Essa conta não fechou</h1><p class="lead">A página que você procurou não existe ou mudou de endereço. Tente uma destas:</p></div><ul class="tags"><li><a href="${site.url('/')}">Início</a></li><li><a href="${site.url('/salario-liquido/')}">Salário líquido</a></li><li><a href="${site.url('/rescisao/')}">Rescisão</a></li><li><a href="${site.url('/calculadoras/')}">Todas as calculadoras</a></li><li><a href="${site.url('/guias/')}">Guias</a></li></ul>`,
    })
  );
}

/** sitemap, robots, manifest, icons, _headers and security.txt. */
function writeSupportFiles(site, pages) {
  const indexable = pages.filter(p => !p.excludeFromSitemap);
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map(p => `<url><loc>${site.abs(p.path)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`
  );
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.abs('/sitemap.xml')}\n`);
  writeFileSync(
    join(dist, 'manifest.webmanifest'),
    JSON.stringify(
      {
        name: `${cfg.name} — calculadoras trabalhistas`,
        short_name: cfg.name,
        description: 'Calculadoras de salário líquido, rescisão, férias e 13º com a conta explicada.',
        lang: 'pt-BR',
        start_url: site.url('/'),
        scope: site.url('/'),
        display: 'standalone',
        background_color: '#f5f1e6',
        theme_color: '#0a6245',
        icons: [
          { src: site.url('/icon-192.png'), sizes: '192x192', type: 'image/png' },
          { src: site.url('/icon-512.png'), sizes: '512x512', type: 'image/png' },
          { src: site.url('/favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      null,
      2
    )
  );
  writeFileSync(
    join(dist, 'favicon.svg'),
    LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(
      ' aria-hidden="true" focusable="false"',
      ''
    )
  );
  for (const notice of copyImages(join(root, 'src/assets'), dist)) console.warn(notice);
  writeFileSync(join(dist, '.nojekyll'), '');
  // security: headers for hosts that accept _headers and a channel for reporting flaws
  writeFileSync(join(dist, '_headers'), headersFile(cfg));
  const sec = securityTxt(cfg, today, site.abs);
  if (sec) {
    mkdirSync(join(dist, '.well-known'), { recursive: true });
    writeFileSync(join(dist, '.well-known/security.txt'), sec);
  }
}

function report({ js, css }, pages, start) {
  const indexable = pages.filter(p => !p.excludeFromSitemap);
  const stubs = pages.filter(p => p.redirect).length;
  console.log(`Date used: ${today} · current table: ${year}${t.provisional ? ' (partly provisional)' : ''}`);
  console.log(`${pages.length - stubs} content pages + ${stubs} redirects + 404 in ${Date.now() - start} ms`);
  console.log(
    `In the sitemap: ${indexable.length} · app.js ${(js.length / 1024).toFixed(1)} KB · site.css ${(css.length / 1024).toFixed(1)} KB`
  );
  if (configWarnings.length) {
    const line = '!'.repeat(78);
    console.warn(
      `\n${line}\n${configWarnings.map(a => 'ATTENTION (LGPD, Brazilian data protection law): ' + a).join('\n')}\n${line}\n`
    );
  }
  for (const notice of shortTextWarnings(pages)) console.warn(notice);
}

function main() {
  const start = Date.now();
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(join(dist, 'assets'), { recursive: true });

  const assets = writeAssets();
  const site = createSite(cfg, ctx, { js: hash(assets.js), css: hash(assets.css) });
  site.context = () => templateContext(site);
  const pages = buildPages(site);
  writePages(site, pages);
  writeSupportFiles(site, pages);
  report(assets, pages, start);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
