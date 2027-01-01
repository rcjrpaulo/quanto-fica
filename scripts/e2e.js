// End-to-end test with the installed Chrome (puppeteer-core, without downloading a browser).
// Usage: npm run e2e. Generates the site, starts a local server on port 8101 and checks, in a real browser:
//  - the filled-in calculators give the same result as the calculation modules;
//  - NO request leaves the site with the default configuration (LGPD, the Brazilian data protection law);
//  - the CSP blocks inline scripts and malicious input does not become code (XSS);
//  - with AdSense/GA4 configured (fake IDs), nothing from third parties loads before consent.
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { chromePath } from './_chrome.js';
import { startServer } from './serve.js';
import { BASE, generate, scoreboard, PORT, root } from './e2e/support.js';
import { defaultTests } from './e2e/default.js';
import { consentTests } from './e2e/consent.js';

const { failures } = scoreboard;
let srv;
let browser;
let code = 0;
try {
  console.log('Generating the site (default configuration)…');
  generate();
  srv = await startServer({ folder: join(root, 'dist'), basePath: BASE, port: PORT });
  browser = await puppeteer.launch({
    executablePath: chromePath(),
    headless: true,
    args: ['--disable-gpu', '--no-first-run', '--disable-extensions'],
  });
  await defaultTests(browser);
  await srv.close();
  srv = null;

  console.log('\nGenerating the test site with ads and analytics configured (fake IDs)…');
  generate({ QF_CONFIG: 'test/fixtures/consent-config.json', QF_DIST: 'dist-test' });
  srv = await startServer({ folder: join(root, 'dist-test'), basePath: BASE, port: PORT });
  await consentTests(browser);
} catch (e) {
  failures.push('unexpected error: ' + (e && e.stack ? e.stack : e));
} finally {
  if (browser) await browser.close();
  if (srv) await srv.close();
}
console.log(`\n${scoreboard.passed} checks passed, ${failures.length} failed.`);
if (failures.length) {
  for (const f of failures) console.error(' - ' + f);
  code = 1;
}
process.exit(code);
