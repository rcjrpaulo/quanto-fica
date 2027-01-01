// Site generation tests: build and check run as on the command line, and the parts of the pages separately.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { JSDOM } from 'jsdom';
import { buildBundle, checkContent, checkPaths, copyImages, shortTextWarnings } from '../scripts/build.js';
import * as calc from '../src/calc/index.js';
import { CALCULATORS } from '../src/ui/calculators.js';
import { createSite, calculatorCards, faqLd, faqHtml, sourcesHtml } from '../src/site/layout.js';
import { homePage, calculatorPage, guidePages, institutionalPages, tablesPage } from '../src/site/pages.js';
import { calculatorForm } from '../src/site/form.js';
import { parseContent, countWords } from '../src/site/content.js';
import { programmaticPages } from '../src/site/programmatic.js';
import { isHttpsUrl, validateConfig } from '../src/site/security.js';
import { generateSite, run, root } from './_site.js';
import { tables, t26, t27 } from './_tables.js';

const read = p => readFileSync(join(root, p), 'utf8');
const cfg = JSON.parse(read('site.config.json'));
const fullCfg = JSON.parse(read('test/fixtures/full-config.json'));
const doc = html => new JSDOM(html).window.document;
const clean = s =>
  s
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const temporaryFolders = [];
const temporary = () => {
  const p = mkdtempSync(join(tmpdir(), 'quanto-fica-'));
  temporaryFolders.push(p);
  return p;
};
let site;
let full;
let in2027;
before(() => {
  site = generateSite('generation');
  full = generateSite('generation-full', { QF_CONFIG: 'test/fixtures/full-config.json' });
  in2027 = generateSite('generation-2027', { QF_TODAY: '2027-06-01' });
});
after(() => {
  for (const s of [site, full, in2027]) s.erase();
  for (const p of temporaryFolders) rmSync(p, { recursive: true, force: true });
});

// ---------- build ----------

test('build: the generated site passes the check in every configuration', () => {
  for (const [s, env] of [
    [site, {}],
    [full, { QF_CONFIG: 'test/fixtures/full-config.json' }],
    [in2027, {}],
  ]) {
    const r = run('check.js', { QF_DIST: s.dist, ...env });
    assert.equal(r.code, 0, r.errors);
    assert.match(r.output, /All good/);
  }
});

test('build: warns that the contact e-mail is missing (LGPD) and stays quiet when it exists', () => {
  assert.match(site.output, /current table: 2026\n/);
  assert.match(site.errors, /ATTENTION \(LGPD, [^)]+\): contactEmail is empty/);
  assert.equal(existsSync(join(site.folder, '.well-known')), false);
  assert.equal(full.errors, '');
  assert.match(full.page('.well-known/security.txt'), /^Contact: mailto:contato@exemplo\.com\.br/);
});

test('build: the page of a salary brings the hand-made calculation', () => {
  const d = doc(site.page('salario-liquido/3000/index.html'));
  assert.equal(clean(d.querySelector('.result-value').textContent), 'R$ 2.751,40'); // 3,000 − 248.60 of INSS
  assert.equal(clean(d.querySelector('h1').textContent), 'Salário líquido de R$ 3.000 em 2026');
});

test('build: after the turn of the year, the short address shows 2027 and 2026 moves to the address with the year', () => {
  assert.match(in2027.output, /current table: 2027/);
  assert.match(in2027.page('salario-liquido/3000/index.html'), /em 2027/);
  assert.match(in2027.page('salario-liquido/2026/3000/index.html'), /<h1>Salário líquido de R\$\u00a03\.000 em 2026/);
  assert.match(
    in2027.page('salario-liquido/2027/3000/index.html'),
    /http-equiv="refresh" content="0; url=\/quanto-fica\/salario-liquido\/3000\/"/
  );
});

test('build: no page shows an invalid value', () => {
  const visit = folder => {
    for (const e of readdirSync(folder, { withFileTypes: true })) {
      const p = join(folder, e.name);
      if (e.isDirectory()) visit(p);
      else if (e.name.endsWith('.html'))
        assert.doesNotMatch(readFileSync(p, 'utf8'), /\bNaN\b|\bundefined\b|\bInfinity\b|\{\{/, p);
    }
  };
  for (const s of [site, in2027]) visit(s.folder);
});

test('build: only generates in folders that start with dist', () => {
  const r = run('build.js', { QF_DIST: 'src' });
  assert.notEqual(r.code, 0);
  assert.match(r.errors, /QF_DIST must be a folder/);
});

test('bundler: refuses a name repeated across modules and a leftover import', () => {
  const sources = { 'a.js': 'export const x = 1;\n', 'b.js': 'const x = 2;\n', 'c.js': "import './effect.js';\n" };
  assert.throws(
    () => buildBundle(['a.js', 'b.js'], m => sources[m]),
    /Name repeated in the bundle: "x" in b\.js and a\.js/
  );
  assert.throws(() => buildBundle(['c.js'], m => sources[m]), /Leftover import\/export in c\.js/);
});

test('build checks: missing text, repeated address, missing image and short text', () => {
  const all = Object.fromEntries(Object.keys(CALCULATORS).map(s => [s, {}]));
  assert.doesNotThrow(() => checkContent(all));
  assert.throws(() => checkContent({ ...all, inss: undefined }), /Missing file content\/calculators\/inss\.html/);
  assert.throws(() => checkPaths([{ path: '/a/' }, { path: '/a/' }]), /Repeated path: \/a\//);
  const warnings = copyImages(join(root, 'missing-folder'), temporary());
  assert.equal(warnings.length, 5);
  assert.match(warnings[0], /src\/assets\/og\.png is missing/);
  assert.deepEqual(shortTextWarnings([{ path: '/a/', words: 300 }, { path: '/b/' }]), []);
  assert.match(
    shortTextWarnings([{ path: '/c/', words: 10 }])[0],
    /1 page\(s\) with fewer than 250 words of text: \/c\//
  );
});

// ---------- ad, Pix and affiliates ----------

test('site with everything on: ad, Pix and affiliate appear where they should, with a safe link', () => {
  const d = doc(full.page('clt-x-pj/index.html'));
  assert.equal(d.querySelector('ins.adsbygoogle').dataset.adSlot, '1111111111');
  assert.equal(d.querySelector('.pix').textContent, 'doacao@exemplo.com.br');
  const links = [...d.querySelectorAll('.affiliate a')];
  assert.deepEqual(
    links.map(a => a.textContent),
    ['Contabilidade <online>', 'https://exemplo.com.br/geral']
  );
  assert.ok(links.every(a => a.rel === 'sponsored nofollow noopener noreferrer'));
  assert.equal(links[0].getAttribute('href'), 'https://exemplo.com.br/conta?a=1&b=2');
  // the first affiliate only applies to its own pages
  assert.equal(doc(full.page('ferias/index.html')).querySelectorAll('.affiliate').length, 1);
  // in the guides, the ad goes before the third subtitle
  const guide = doc(full.page('guias/clt-ou-pj/index.html'));
  const before = [...guide.querySelectorAll('article h2, article .ad-slot')].map(e => e.className || e.tagName);
  assert.deepEqual(before.slice(0, 4), ['H2', 'H2', 'ad-slot', 'H2']);
  assert.equal(guide.querySelector('.ad-slot ins').dataset.adSlot, '2222222222');
});

test('default site: no ad, no Pix, no affiliate, no cookie notice', () => {
  const d = doc(site.page('clt-x-pj/index.html'));
  assert.equal(d.querySelector('.ad-slot, .support, .affiliate, #consent'), null);
  assert.equal(d.documentElement.hasAttribute('data-ads'), false);
});

// ---------- parts ----------

const ctxFor = (year, tabs = tables) => ({
  today: `${year}-06-01`,
  year,
  t: tabs[year],
  tables: tabs,
  years: calc.availableYears(tabs),
  workHours: calc.currentWorkHours(tabs[year], `${year}-06-01`),
});
const siteFor = (c, ctx) => {
  const s = createSite(c, ctx, { js: 'a', css: 'b' });
  s.context = () => ({ ...calc, t: ctx.t, v: {} });
  return s;
};

test('with a single year of tables, the home page does not compare with the previous year', () => {
  const s = siteFor(cfg, ctxFor(2026, { 2026: t26 }));
  const html = homePage(s, []).html;
  assert.match(html, /O que mudou para 2026/);
  assert.doesNotMatch(html, /\(era /);
  const with2027 = homePage(siteFor(cfg, ctxFor(2026, { 2026: t26, 2027: t27 })), []).html;
  assert.match(
    clean(with2027),
    /R\$ 1\.743,00<\/b><span>Salário mínimo de 2027 \(era R\$ 1\.621,00 em 2026: \+7,53%\)/
  ); // 1,743 ÷ 1,621 − 1
  assert.match(clean(with2027), /Novo limite de faturamento do MEI em 2027 \(era R\$ 81\.000\)/);
});

test('with a single year of tables, the per-amount pages do not mention another year', () => {
  const pages = programmaticPages(siteFor(cfg, ctxFor(2026, { 2026: t26 })));
  const p = pages.find(x => x.path === '/salario-liquido/3000/');
  assert.doesNotMatch(p.html, /E em 20\d\d\?/);
});

test('equal brackets in both years and a longer unemployment insurance waiting period change the text of the per-amount pages', () => {
  const sameTable = { ...structuredClone(t26), year: 2027 };
  sameTable.unemploymentInsurance.installments['1'] = [{ minMonths: 18, installments: 4 }];
  const pages = programmaticPages(siteFor(cfg, ctxFor(2027, { 2026: t26, 2027: sameTable })));
  const text = path => clean(doc(pages.find(x => x.path === path).html).querySelector('main').textContent);
  assert.match(
    text('/salario-liquido/3000/'),
    /rendiam R\$ 2\.751,40 líquidos, o mesmo valor\. As faixas que atingem esse salário não mudaram/
  );
  const oneYear = text('/rescisao/3000-reais-1-ano/');
  assert.match(oneYear, /preciso ter pelo menos 18 meses/);
  assert.match(oneYear, /Com esse tempo de trabalho não há direito na primeira solicitação/);
});

test('tables page: a year without a work hours transition and without the source of the reduction', () => {
  const t = structuredClone(t26);
  delete t.labor.transition;
  delete t.irrf.reductionSource;
  const rows = tab =>
    [...doc(tablesPage(siteFor(cfg, ctxFor(2026, { 2026: tab }))).html).querySelectorAll('tr')].map(e =>
      clean(e.textContent)
    );
  assert.ok(rows(t).includes('Jornada semanal máxima44 horas'));
  assert.ok(rows(t).includes('Divisor do salário-hora220'));
  assert.ok(rows(t26).includes('Divisor do salário-hora220; 210 a partir de 16/12/2026'));
});

test('per-amount pages without a provisional part do not bring the notice', () => {
  const final = structuredClone(t27);
  for (const k of ['inss', 'unemploymentInsurance']) final[k].provisional = false;
  const pages = programmaticPages(siteFor(cfg, ctxFor(2027, { 2026: t26, 2027: final })));
  const p = pages.find(x => x.path === '/rescisao/3000-reais-1-ano/');
  assert.doesNotMatch(p.html, /tabela provisória/i);
});

test('without basePath, the addresses start at the root; the menu marks the current page', () => {
  const s = createSite({ ...cfg, baseUrl: 'https://exemplo.com.br/', basePath: undefined }, ctxFor(2026), {
    js: 'a',
    css: 'b',
  });
  const d = doc(s.page({ path: '/ferias/', title: 'T <b>', description: 'D', body: '' }));
  assert.equal(d.querySelector('link[rel="canonical"]').href, 'https://exemplo.com.br/ferias/');
  assert.equal(d.querySelector('.menu [aria-current="page"]').getAttribute('href'), '/ferias/');
  assert.equal(d.title, 'T <b> | Quanto Fica');
  assert.equal(d.querySelector('.breadcrumbs'), null);
});

test('the privacy notice mentions only the configured service', () => {
  const page = c =>
    doc(
      createSite({ ...cfg, ...c }, ctxFor(2026), { js: 'a', css: 'b' }).page({
        path: '/x/',
        title: 'T',
        description: 'D',
        body: '',
      })
    );
  const onlyGa = page({ ga4Id: 'G-TESTE00000' }).getElementById('consent');
  assert.match(onlyGa.textContent, /Google Analytics/);
  assert.doesNotMatch(onlyGa.textContent, /AdSense/);
  assert.equal(onlyGa.querySelector('[name="ads"]'), null);
  const onlyAds = page({ adsenseClient: 'ca-pub-0000000000000000' }).getElementById('consent');
  assert.doesNotMatch(onlyAds.textContent, /Analytics/);
  assert.equal(onlyAds.querySelector('[name="analytics"]'), null);
});

test('an ad without a configured slot comes out without the slot number', () => {
  const s = createSite({ ...cfg, adsenseClient: 'ca-pub-0000000000000000' }, ctxFor(2026), { js: 'a', css: 'b' });
  assert.doesNotMatch(s.adSlot('result'), /data-ad-slot/);
  assert.equal(createSite({ ...cfg, affiliates: undefined }, ctxFor(2026), {}).affiliates('x'), '');
});

test('minimal content: guide, calculator and institutional page without the optional fields', () => {
  const s = siteFor(fullCfg, ctxFor(2026));
  const guide = (slug, extra = {}) => ({
    slug,
    meta: { title: `Guia ${slug}`, description: `Descrição ${slug}`, ...extra },
    body: '<p>Texto</p>',
  });
  const { pages, rendered } = guidePages(s, [guide('b', { guides: 'a' }), guide('a', { order: '1' }), guide('c')]);
  assert.deepEqual(
    rendered.map(g => g.slug),
    ['a', 'b', 'c'],
    'a guide without an order goes to the end'
  );
  const d = doc(pages[0].html);
  assert.equal(d.querySelector('h1').textContent, 'Guia b');
  assert.match(d.querySelector('.year-badge').textContent, /01\/06\/2026/);
  assert.equal(d.querySelector('.grid a').getAttribute('href'), '/quanto-fica/guias/a/');
  assert.match(doc(pages[3].html).querySelector('.card span').textContent, /Descrição a/);

  const content = {
    meta: { title: 'Juros', h1: 'Juros', summary: 'R', description: 'D', guides: 'a, missing' },
    body: '<p>x</p>',
  };
  const c = calculatorPage(s, 'juros-compostos', content, '', rendered);
  assert.equal(c.words, 1);
  const dc = doc(c.html);
  assert.equal([...dc.querySelectorAll('.card')].filter(a => /guias/.test(a.getAttribute('href'))).length, 1);
  assert.equal(dc.querySelector('.source'), null, 'a calculator without a yearly table cites no source');

  const [i] = institutionalPages(s, [{ slug: 'sobre', meta: { title: 'Sobre', description: 'D' }, body: '' }]);
  assert.equal(doc(i.html).querySelector('h1').textContent, 'Sobre');

  const start = doc(homePage(s, rendered).html);
  assert.ok([...start.querySelectorAll('.card span')].some(e => e.textContent === 'Descrição a'));
});

test('frequently asked questions and sources: empty ones produce no block; a source without https is refused', () => {
  assert.equal(faqLd([]), null);
  assert.equal(faqLd(undefined), null);
  assert.equal(faqHtml(undefined), '');
  assert.equal(sourcesHtml(t26, ['missing']), '');
  assert.equal((sourcesHtml(t26, ['inss', 'inss']).match(/<a /g) || []).length, 1, 'a repeated source appears once');
  assert.throws(
    () => sourcesHtml({ ...t26, inss: { source: { name: 'X', url: 'http://exemplo.com' } } }, ['inss']),
    /is not https/
  );
  assert.equal(calculatorCards(siteFor(cfg, ctxFor(2026)), ['missing']), '<ul class="grid"></ul>');
});

test('form: required, hidden and suffixed fields, and an escaped value', () => {
  const def = {
    fields: [
      { name: 'a', param: 'a', label: 'A <b>', type: 'integer', defaultValue: '"1"', suffix: 'h', required: true },
      { name: 'b', param: 'b', label: 'B', type: 'checkbox', defaultValue: true, showIf: { field: 'c', in: ['x'] } },
      {
        name: 'c',
        param: 'c',
        label: 'C',
        type: 'select',
        defaultValue: '2',
        options: [
          { value: '1', label: 'um' },
          { value: '2', label: 'dois' },
          { value: '3', label: 'três', showIf: { field: 'b', in: ['não'] } },
        ],
      },
      { name: 'd', param: 'd', label: 'D', type: 'number', defaultValue: null },
    ],
  };
  const f = doc(calculatorForm('x', def, {}, tables).html);
  assert.equal(f.querySelector('[name="a"]').value, '"1"');
  assert.equal(f.querySelector('[name="a"]').required, true);
  assert.equal(f.querySelector('[data-field="b"]').hidden, true);
  assert.equal(f.querySelector('[name="b"]').checked, true);
  assert.equal(f.querySelector('[name="c"]').value, '2');
  assert.equal(f.querySelector('option[value="3"]').disabled, true);
  assert.equal(f.querySelector('[name="d"]').value, '');
  assert.equal(f.querySelector('details, [name="ano"]'), null);
});

test('content reading: a comment and a line without a colon in the front matter are ignored', () => {
  assert.deepEqual(parseContent('---\n# note: x\nno value\n: empty\na: 1\n---\nx').meta, { a: '1' });
  assert.equal(countWords('<script>var a = 1</script>'), 0);
});

test('configuration: an address that is too long, an affiliate that is not an object and wrong types are refused', () => {
  assert.equal(isHttpsUrl('https://exemplo.com/' + 'a'.repeat(500)), false);
  assert.equal(isHttpsUrl(undefined), false);
  assert.throws(
    () => validateConfig({ ...cfg, affiliates: { x: 'https://exemplo.com' } }),
    /affiliates\.x: must be an object/
  );
  assert.throws(() => validateConfig({}), /name: required text[\s\S]*baseUrl[\s\S]*basePath/);
  assert.throws(() => validateConfig({ ...cfg, contactEmail: 5, pixKey: 5 }), /contactEmail[\s\S]*pixKey/);
  assert.equal(validateConfig({ ...cfg, affiliates: undefined, adsenseSlots: undefined }).length, 1);
});

// ---------- check ----------

const CSP = "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const BASE = '/quanto-fica';
/** Correct page, with replaceable parts to cause one problem at a time. */
const page = (
  n,
  o = {}
) => `<!DOCTYPE html><html${o.lang ?? ' lang="pt-BR"'}><head>${o.csp ?? `<meta http-equiv="Content-Security-Policy" content="${CSP}">`}
${o.referrer ?? '<meta name="referrer" content="strict-origin-when-cross-origin">'}${o.title ?? `<title>Página ${n}</title>`}${o.description ?? `<meta name="description" content="Descrição ${n}">`}
${o.canonical ?? `<link rel="canonical" href="https://rcjrpaulo.github.io/quanto-fica/${n}/">`}${o.og ?? '<meta property="og:image" content="x"><meta name="twitter:card" content="x">'}${o.head || ''}
<link rel="stylesheet" href="${BASE}/assets/site.css?v=1"><script defer src="${BASE}/assets/app.js?v=1"></script></head><body>${o.h1 ?? '<h1 id="topo">x</h1>'}${o.body || ''}</body></html>`;

const validFiles = () => ({
  'index.html': page('home', {
    body: `<a href="${BASE}/">i</a><a href="#topo">t</a><a href="https://rcjrpaulo.github.io/quanto-fica/404.html?x=1#topo">4</a><a href="mailto:contato@exemplo.com.br">m</a><a href="https://www.gov.br/" rel="noopener noreferrer">g</a>`,
  }),
  '404.html': page('404', { head: '<meta name="robots" content="noindex, follow">' }),
  'sitemap.xml': '<urlset><url><loc>https://rcjrpaulo.github.io/quanto-fica/</loc></url></urlset>',
  'manifest.webmanifest': JSON.stringify({ start_url: `${BASE}/`, icons: [{ src: `${BASE}/icon-192.png` }] }),
  'assets/app.js': "const a = 'https://www.googletagmanager.com/x';",
  'assets/site.css': 'body{color:red}',
  ...Object.fromEntries(
    [
      'robots.txt',
      'favicon.svg',
      'favicon.png',
      'og.png',
      'apple-touch-icon.png',
      'icon-192.png',
      'icon-512.png',
      '_headers',
      '.nojekyll',
    ].map(a => [a, ''])
  ),
});

function check(files, env = {}) {
  const folder = temporary();
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  }
  return run('check.js', { QF_DIST: relative(root, folder), ...env });
}

test('check: a minimal correct site passes', () => {
  const r = check(validFiles());
  assert.equal(r.errors, '');
  assert.equal(r.code, 0);
  assert.match(r.output, /2 HTML files · 1 indexable pages/);
  assert.match(r.output, /3 internal links and 1 external links/);
});

test('check: without a generated site, tells you to run the build', () => {
  const r = run('check.js', { QF_DIST: 'dist-unit-missing' });
  assert.equal(r.code, 1);
  assert.match(r.errors, /Run "npm run build" first/);
});

test('check: reports each security problem', () => {
  const cases = {
    'no-csp': [{ csp: '' }, 'no Content-Security-Policy'],
    'weak-csp': [
      {
        csp: "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self' 'unsafe-inline' https://x.com\">",
      },
      "CSP without object-src 'none'",
      'script-src missing or with unsafe-inline',
      'CSP mentions an external domain',
    ],
    'csp-without-script': [
      { csp: '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'">' },
      'script-src missing',
    ],
    referrer: [{ referrer: '' }, 'no referrer meta'],
    inline: [{ body: '<script>alert(1)</script>' }, 'inline script'],
    outside: [
      { body: '<script src="https://x.com/a.js"></script>' },
      'script from outside the site: https://x.com/a.js',
    ],
    ld: [{ body: '<script type="application/ld+json">{x</script>' }, 'invalid JSON-LD'],
    event: [{ body: '<p onclick="x()">a</p>' }, 'inline event attribute'],
    style: [{ body: '<p style="color:red">a</p><style>p{}</style>' }, 'inline style attribute', 'inline <style> block'],
    js: [{ body: '<a href="javascript:alert(1)">a</a>' }, 'javascript:/data: address'],
    asset: [{ body: '<img src="https://x.com/a.png">' }, 'resource loaded from outside the site: https://x.com/a.png'],
    frame: [{ body: '<iframe></iframe>' }, 'iframe/object/embed in the page'],
    secret: [{ body: 'AKIA' + 'A'.repeat(16) }, 'machine path or secret'],
    email: [{ body: 'someone@' + 'gmail.com' }, 'personal e-mail in the published file'],
  };
  const valid = validFiles();
  for (const [n, [o]] of Object.entries(cases)) valid[`${n}/index.html`] = page(n, o);
  const r = check(valid);
  assert.equal(r.code, 1);
  for (const [n, [, ...messages]] of Object.entries(cases))
    for (const m of messages) assert.ok(r.errors.includes(` - /${n}/index.html: ${m}`), `${n}: ${m}\n${r.errors}`);
  assert.ok(!r.errors.includes(' - /index.html'), 'the correct pages are not reported');
});

test('check: reports each SEO, link and redirect problem', () => {
  const cases = {
    lang: [{ lang: '' }, 'no lang="pt-BR"'],
    title: [{ title: '' }, 'no <title>'],
    'empty-title': [{ title: '<title> </title>' }, 'no <title>'],
    description: [{ description: '' }, 'no description'],
    canonical: [{ canonical: '' }, 'no canonical'],
    'canonical-outside': [
      { canonical: '<link rel="canonical" href="https://other.com/">' },
      'canonical outside baseUrl',
    ],
    og: [{ og: '' }, 'no Open Graph/Twitter Card'],
    h1: [{ h1: '' }, 'must have exactly one <h1>'],
    'repeated-a': [{ title: '<title>Igual</title>', description: '<meta name="description" content="Igual">' }],
    'repeated-b': [
      { title: '<title>Igual</title>', description: '<meta name="description" content="Igual">' },
      'repeated title (also in /repeated-a/index.html)',
      'repeated description (also in /repeated-a/index.html)',
    ],
    long: [{ description: `<meta name="description" content="${'a'.repeat(321)}">` }, 'description too long (321)'],
    http: [
      { body: '<a href="http://x.com" rel="noopener noreferrer">a</a>' },
      'external link without https: http://x.com',
    ],
    rel: [{ body: '<a href="https://x.com">a</a>' }, 'external link without rel="noopener noreferrer"'],
    base: [
      { body: '<a href="/other/">a</a><img src="/a.png">' },
      'internal link that ignores the basePath: /other/',
      'resource that ignores the basePath: /a.png',
    ],
    broken: [
      { body: `<a href="${BASE}/missing/">a</a><img src="${BASE}/missing.png">` },
      `broken link: ${BASE}/missing/`,
      `resource does not exist: ${BASE}/missing.png`,
    ],
    anchor: [{ body: `<a href="${BASE}/#missing">a</a>` }, `anchor does not exist: ${BASE}/#missing`],
    redirect: [
      { head: '<meta http-equiv="refresh" content="0; url=https://x.com/">' },
      'redirect to a missing or external page',
    ],
  };
  const files = validFiles();
  for (const [n, [o]] of Object.entries(cases)) files[`${n}/index.html`] = page(n, o);
  files['go/index.html'] = page('go', {
    head: `<meta http-equiv="refresh" content="0; url=${BASE}/">`,
    lang: '',
  });
  const r = check(files);
  assert.equal(r.code, 1);
  for (const [n, [, ...messages]] of Object.entries(cases))
    for (const m of messages) assert.ok(r.errors.includes(` - /${n}/index.html: ${m}`), `${n}: ${m}\n${r.errors}`);
  assert.ok(!r.errors.includes('/go/'), 'an internal redirect is accepted and does not need SEO');
});

test('check: reports missing files and wrong addresses in the sitemap, the manifest, the CSS and the JavaScript', () => {
  const invalid = {
    ...validFiles(),
    'sitemap.xml': '<loc>https://other.com/</loc><loc>https://rcjrpaulo.github.io/quanto-fica/missing/</loc>',
    'manifest.webmanifest': JSON.stringify({ start_url: '/', icons: [{ src: `${BASE}/missing.png` }] }),
    'assets/app.js': "fetch('https://spy.com/x'); a('https://www.gov.br/x')",
    'assets/site.css': "@font-face{src:url('https://x.com/f.woff')}",
  };
  delete invalid['og.png'];
  let r = check(invalid, { QF_CONFIG: 'test/fixtures/consent-config.json' });
  for (const m of [
    'missing file og.png',
    'missing .well-known/security.txt',
    'missing page: https://other.com/',
    'missing page: https://rcjrpaulo.github.io/quanto-fica/missing/',
    'start_url ignores',
    `icon does not exist: ${BASE}/missing.png`,
    'site.css loads an external resource',
    'unexpected external address: https://spy.com',
  ])
    assert.ok(r.errors.includes(m), m + '\n' + r.errors);
  assert.match(r.errors, /\n8 problem\(s\)/);

  r = check({ 'a.html': '<p>' + '<a href="http://x.com">x</a>'.repeat(60) });
  assert.match(r.errors, /\.\.\. and \d+ more/, 'the long list is cut at 60');
  assert.ok(!r.errors.includes('Error: '), 'a missing file is reported, it does not bring the check down');
});

test('check: gmail only passes if it is the configured contact e-mail', () => {
  const contact = 'site.example@' + 'gmail.com';
  const config = join(temporary(), 'config.json');
  writeFileSync(config, JSON.stringify({ ...cfg, contactEmail: contact }));
  const files = { ...validFiles(), '.well-known/security.txt': `Contact: mailto:${contact}` };
  assert.equal(check(files, { QF_CONFIG: relative(root, config) }).code, 0);
  assert.equal(check(files).code, 1);
});

test('check: site without basePath and with the services on', () => {
  const folder = temporary();
  const config = join(folder, 'config.json');
  writeFileSync(
    config,
    JSON.stringify({ baseUrl: 'https://exemplo.com.br/', adsenseClient: 'ca-pub-0000000000000000' })
  );
  const files = Object.fromEntries(
    Object.entries(validFiles()).map(([k, v]) => [
      k,
      v
        .replaceAll('https://rcjrpaulo.github.io/quanto-fica', 'https://exemplo.com.br')
        .replaceAll(BASE + '/', '/')
        .replaceAll("script-src 'self'", "script-src 'self' https://pagead2.googlesyndication.com"),
    ])
  );
  const r = check(files, { QF_CONFIG: relative(root, config) });
  assert.equal(r.errors, '');
  assert.equal(r.code, 0);
});
