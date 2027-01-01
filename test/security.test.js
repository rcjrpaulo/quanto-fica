// Security tests: malicious input coming from the address, from localStorage and from the configuration
// must not become HTML, a script or a dangerous link, nor change prototypes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { esc } from '../src/ui/render.js';
import { CALCULATORS, parseValues, resultHtml, defaultValues } from '../src/ui/calculators.js';
import {
  safeValue,
  parseStored,
  readUrl,
  safeYear,
  isValidDate,
  parseConsent,
  serializeConsent,
  isValidAdsenseId,
  isValidGa4Id,
  siteKeys,
} from '../src/ui/safe.js';
import { validateConfig, buildCsp, cspDirectives, headersFile, securityTxt, isHttpsUrl } from '../src/site/security.js';
import { buildBundle } from '../scripts/build.js';
import { tables, t26 } from './_tables.js';

const PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '"><script>alert(1)</script>',
  "'><svg/onload=alert(1)>",
  'javascript:alert(1)',
  '<iframe src="javascript:alert(1)"></iframe>',
  '{{constructor.constructor("alert(1)")()}}',
  '__proto__',
  'constructor',
  '1e999',
  '-1e999',
  'NaN',
  '9'.repeat(400),
  '\u0000\u202e<b>x</b>',
  '2026-13-45',
  '../../etc/passwd',
];
const DANGEROUS_PATTERNS = [
  /<img/i,
  /<script/i,
  /<svg[^>]*onload/i,
  /<iframe/i,
  /onerror\s*=/i,
  /onload\s*=/i,
  /javascript:/i,
  /alert\(1\)/,
  /constructor\.constructor/,
];
const ctx = { t: t26, today: '2026-12-30', base: '/quanto-fica', tables };
const baseCfg = {
  name: 'Quanto Fica',
  baseUrl: 'https://example.github.io/quanto-fica',
  basePath: '/quanto-fica',
  contactEmail: '',
  adsenseClient: '',
  ga4Id: '',
  affiliates: {},
  pixKey: '',
};

test('esc: escapes everything that could open a tag or close an attribute', () => {
  assert.equal(
    esc('<img src=x onerror="a(\'b\')">&`'),
    '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;&#96;'
  );
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(12.5), '12.5');
});

test('safeValue: only accepts the format of the field type', () => {
  const money = { name: 'gross', type: 'money' };
  assert.equal(safeValue(money, '5.000,00'), '5.000,00');
  assert.equal(safeValue(money, 5000), '5000');
  assert.equal(safeValue(money, ''), '');
  for (const p of PAYLOADS.filter(x => !/^[\d.,\s-]+$/.test(x))) assert.equal(safeValue(money, p), undefined, p);
  assert.equal(safeValue(money, '9'.repeat(400)), undefined);
  assert.equal(safeValue(money, { toString: () => '<b>' }), undefined);
  assert.equal(safeValue(money, ['1']), undefined);

  const data = { name: 'hireDate', type: 'date' };
  assert.equal(safeValue(data, '2026-02-28'), '2026-02-28');
  assert.equal(safeValue(data, '2026-02-30'), undefined);
  assert.equal(safeValue(data, '2026-13-45'), undefined);
  assert.equal(safeValue(data, '"><svg onload=alert(1)>'), undefined);

  const sel = {
    name: 'type',
    type: 'select',
    options: [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ],
  };
  assert.equal(safeValue(sel, 'b'), 'b');
  assert.equal(safeValue(sel, '__proto__'), undefined);
  assert.equal(safeValue(sel, '<img src=x onerror=alert(1)>'), undefined);

  const box = { name: 'x', type: 'checkbox' };
  assert.equal(safeValue(box, '1'), true);
  assert.equal(safeValue(box, 'false'), false);
  assert.equal(safeValue(box, '<script>'), undefined);
  assert.equal(safeValue({ name: 'y', type: 'unknown' }, 'abc'), undefined);
});

test('isValidDate and safeYear', () => {
  assert.equal(isValidDate('2024-02-29'), true);
  assert.equal(isValidDate('2025-02-29'), false);
  assert.equal(isValidDate('1800-01-01'), false);
  assert.equal(isValidDate('2026-1-1'), false);
  assert.equal(safeYear('2027', tables, 2026), '2027');
  assert.equal(safeYear('__proto__', tables, 2026), '2026');
  assert.equal(safeYear('constructor', tables, 2026), '2026');
  assert.equal(safeYear('1999', tables, 2026), '2026');
  assert.equal(safeYear(null, tables, 2026), '2026');
  assert.equal(safeYear('2027<script>', tables, 2026), '2026');
});

test('readUrl: malicious parameters are discarded, the valid ones stay', () => {
  const def = CALCULATORS.rescisao;
  const q =
    '?salario=4500&tipo=' +
    encodeURIComponent('<img src=x onerror=alert(1)>') +
    '&admissao=' +
    encodeURIComponent('"><script>alert(1)</script>') +
    '&saida=2026-10-20&__proto__=1&constructor=2&naoexiste=3';
  const v = readUrl(q, def);
  assert.equal(Object.getPrototypeOf(v), null);
  assert.deepEqual({ ...v }, { salary: '4500', exitDate: '2026-10-20' });
  assert.equal({}.polluted, undefined);
});

test('parseStored: hostile JSON neither pollutes prototypes nor lets free text through', () => {
  const def = CALCULATORS['salario-liquido'];
  const hostile =
    '{"gross":"<img src=x onerror=alert(1)>","dependents":"2","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"other":"x"}';
  const v = parseStored(hostile, def);
  assert.deepEqual({ ...v }, { dependents: '2' });
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  assert.deepEqual({ ...parseStored('not json', def) }, {});
  assert.deepEqual({ ...parseStored('[1,2,3]', def) }, {});
  assert.deepEqual({ ...parseStored('"text"', def) }, {});
  assert.deepEqual({ ...parseStored('null', def) }, {});
  assert.deepEqual({ ...parseStored(null, def) }, {});
  assert.deepEqual(
    { ...parseStored('{"gross":"' + '1'.repeat(5000) + '"}', def) },
    {},
    'text that is too long is ignored'
  );
});

test('parseValues: what reaches the calculations is a number, a boolean, a valid date or a declared option', () => {
  for (const [slug, def] of Object.entries(CALCULATORS)) {
    for (const p of PAYLOADS) {
      const raw = Object.fromEntries(def.fields.map(c => [c.name, p]));
      const v = parseValues(def, raw);
      for (const c of def.fields) {
        const x = v[c.name];
        if (c.type === 'checkbox') assert.equal(typeof x, 'boolean', `${slug}.${c.name}`);
        else if (c.type === 'select')
          assert.ok(
            c.options.some(o => o.value === x),
            `${slug}.${c.name} = ${x}`
          );
        else if (c.type === 'date') assert.ok(x === '' || isValidDate(x), `${slug}.${c.name} = ${x}`);
        else
          assert.ok(
            x === '' || (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e12),
            `${slug}.${c.name} = ${x}`
          );
      }
    }
  }
});

test('resultHtml: no payload appears in the HTML of any calculator', () => {
  let checkedCount = 0;
  for (const [slug, def] of Object.entries(CALCULATORS)) {
    const defaults = defaultValues(def, ctx);
    for (const p of PAYLOADS) {
      // all the fields at once
      const all = Object.fromEntries(def.fields.map(c => [c.name, p]));
      // and one field at a time, with the others at their defaults
      const cases = [all, ...def.fields.map(c => ({ ...defaults, [c.name]: p }))];
      for (const raw of cases) {
        let html;
        try {
          html = resultHtml(slug, raw, t26, ctx);
        } catch {
          continue; // a calculation error becomes the fixed error message in the browser; there is no HTML from the payload
        }
        assert.equal(typeof html, 'string');
        for (const re of DANGEROUS_PATTERNS)
          assert.ok(!re.test(html), `${slug}: payload ${p} appeared in the HTML (${re})`);
        assert.ok(
          !html.includes('NaN') && !html.includes('undefined') && !html.includes('Infinity'),
          `${slug}: invalid value in the HTML with ${p}`
        );
        checkedCount++;
      }
    }
  }
  assert.ok(checkedCount > 1000, `too few cases checked: ${checkedCount}`);
  assert.equal({}.polluted, undefined);
});

test('resultHtml: an object with __proto__ or extra keys does not change the result', () => {
  const def = CALCULATORS['salario-liquido'];
  const clean = resultHtml('salario-liquido', { ...defaultValues(def, ctx), gross: '6.000,00' }, t26, ctx);
  const dirty = JSON.parse('{"gross":"6.000,00","__proto__":{"dependents":"9"},"extra":"<script>"}');
  assert.equal(resultHtml('salario-liquido', { ...defaultValues(def, ctx), ...dirty }, t26, ctx), clean);
});

test('consent: only accepts the exact format; nothing comes accepted by default', () => {
  assert.equal(parseConsent(null), null);
  assert.equal(parseConsent(''), null);
  assert.equal(parseConsent('yes'), null);
  assert.equal(parseConsent('{"v":2,"ads":"true","analytics":true}'), null);
  assert.equal(parseConsent('{"v":3,"ads":true,"analytics":true}'), null);
  assert.equal(parseConsent('{"ads":true,"analytics":true}'), null);
  assert.equal(parseConsent('[true,true]'), null);
  assert.deepEqual(parseConsent('{"v":2,"ads":false,"analytics":true}'), {
    ads: false,
    analytics: true,
  });
  assert.deepEqual(
    parseConsent(serializeConsent({ ads: 'yes', analytics: 1 })),
    { ads: false, analytics: false },
    'only a real true counts as consent'
  );
  assert.deepEqual(parseConsent(serializeConsent({ ads: true, analytics: false })), {
    ads: true,
    analytics: false,
  });
});

test('Google identifiers and keys of the site', () => {
  assert.equal(isValidAdsenseId('ca-pub-1234567890123456'), true);
  assert.equal(isValidAdsenseId('ca-pub-123"><script>'), false);
  assert.equal(isValidAdsenseId(undefined), false);
  assert.equal(isValidGa4Id('G-ABC123DEF4'), true);
  assert.equal(isValidGa4Id('G-abc&x=1'), false);
  assert.deepEqual(siteKeys(['qf:inputs:rescisao', 'other:x', 'qf:privacy', null, 'xqf:y'], 'qf:'), [
    'qf:inputs:rescisao',
    'qf:privacy',
  ]);
});

test('isHttpsUrl: https only, without credentials', () => {
  assert.equal(isHttpsUrl('https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm'), true);
  assert.equal(isHttpsUrl('http://example.com'), false);
  assert.equal(isHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isHttpsUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isHttpsUrl('//example.com'), false);
  assert.equal(isHttpsUrl('https://user:password@example.com'), false);
  assert.equal(isHttpsUrl(''), false);
});

test('every source cited in the tables is https', () => {
  const visit = (o, path) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (k === 'url') assert.ok(isHttpsUrl(v), `${path}.url = ${v}`);
      else visit(v, path + '.' + k);
    }
  };
  for (const [year, t] of Object.entries(tables)) visit(t, year);
});

test('validateConfig: refuses values that could inject code or dangerous links', () => {
  assert.deepEqual(validateConfig({ ...baseCfg, contactEmail: 'contact@example.com' }), []);
  assert.equal(validateConfig(baseCfg).length, 1, 'an empty e-mail produces a warning, not an error');
  assert.equal(
    validateConfig({ ...baseCfg, adsenseClient: 'ca-pub-1234567890123456' }).length,
    2,
    'ads without an e-mail: stronger warning'
  );
  const invalid = [
    { baseUrl: 'http://example.github.io/quanto-fica' },
    { baseUrl: 'javascript:alert(1)' },
    { basePath: '/quanto-fica"><script>' },
    { basePath: '/other' },
    { contactEmail: 'a@b.com"><script>alert(1)</script>' },
    { adsenseClient: 'ca-pub-1"></script><script>alert(1)</script>' },
    { ga4Id: "G-X');alert(1);//" },
    { name: '<script>alert(1)</script>' },
    { pixKey: '<img src=x onerror=alert(1)>' },
    { affiliates: { x: { label: 'X', url: 'javascript:alert(1)' } } },
    { affiliates: { x: { label: 'X', url: 'http://example.com' } } },
    { adsenseSlots: { default: '123"><script>' } },
  ];
  for (const r of invalid)
    assert.throws(() => validateConfig({ ...baseCfg, ...r }), /invalid site\.config\.json/, JSON.stringify(r));
});

test('default CSP: own origin only, no inline and no eval for scripts', () => {
  const d = cspDirectives(baseCfg);
  assert.deepEqual(d['default-src'], ["'self'"]);
  assert.deepEqual(d['script-src'], ["'self'"]);
  assert.deepEqual(d['style-src'], ["'self'"]);
  assert.deepEqual(d['connect-src'], ["'self'"]);
  assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(d['base-uri'], ["'self'"]);
  assert.deepEqual(d['form-action'], ["'self'"]);
  assert.deepEqual(d['frame-src'], ["'none'"]);
  const csp = buildCsp(baseCfg);
  assert.ok(!/unsafe-inline|unsafe-eval/.test(csp));
  assert.ok(!/google|doubleclick|https:/.test(csp), 'no third-party domains in the default configuration');
});

test('CSP with AdSense/GA4: Google domains only get in when configured; scripts still have no inline/eval', () => {
  const onlyGa = cspDirectives({ ...baseCfg, ga4Id: 'G-ABC123DEF4' });
  assert.ok(onlyGa['script-src'].includes('https://www.googletagmanager.com'));
  assert.ok(!onlyGa['script-src'].some(x => /googlesyndication/.test(x)));
  assert.deepEqual(onlyGa['style-src'], ["'self'"]);
  const all = cspDirectives({ ...baseCfg, ga4Id: 'G-ABC123DEF4', adsenseClient: 'ca-pub-1234567890123456' });
  assert.ok(all['script-src'].includes('https://pagead2.googlesyndication.com'));
  assert.ok(!all['script-src'].some(x => /unsafe/.test(x)), 'script-src never gets unsafe-inline or unsafe-eval');
  assert.ok(all['frame-src'].length > 0 && !all['frame-src'].includes("'none'"));
  assert.deepEqual(all['object-src'], ["'none'"]);
});

test('_headers and security.txt', () => {
  const h = headersFile(baseCfg);
  for (const expected of [
    'Content-Security-Policy:',
    "frame-ancestors 'none'",
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy:',
    'Strict-Transport-Security: max-age=31536000',
  ]) {
    assert.ok(h.includes(expected), expected);
  }
  assert.equal(
    securityTxt(baseCfg, '2026-12-30', p => 'https://example.github.io/quanto-fica' + p),
    ''
  );
  const s = securityTxt(
    { ...baseCfg, contactEmail: 'contact@example.com' },
    '2026-12-30',
    p => 'https://example.github.io/quanto-fica' + p
  );
  assert.match(s, /^Contact: mailto:contact@example\.com\n/);
  assert.match(s, /Expires: 2027-06-30T00:00:00Z/);
});

test('browser bundle: no eval, no Function, no document.write and a single innerHTML spot', () => {
  const js = buildBundle();
  assert.ok(!/\beval\s*\(/.test(js), 'eval');
  assert.ok(!/new\s+Function\s*\(/.test(js), 'new Function');
  assert.ok(!/document\.write/.test(js), 'document.write');
  assert.ok(!/insertAdjacentHTML|outerHTML/.test(js), 'insertAdjacentHTML/outerHTML');
  assert.equal((js.match(/\.innerHTML\s*=/g) || []).length, 1, 'innerHTML only in paint()');
  assert.ok(
    !/import\s|export\s/.test(js.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g, '')),
    'leftover import/export'
  );
});

test('repository: default configuration without third-party services and without personal data', () => {
  const cfg = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
  assert.equal(cfg.adsenseClient, '', 'AdSense off by default');
  assert.equal(cfg.ga4Id, '', 'GA4 off by default');
  assert.equal(cfg.pixKey, '', 'Pix off by default');
});
