// Generates the site images (og.png and icons) in src/assets/, with the Chrome installed on the machine.
// Usage: npm run og. The images are versioned; the build only copies them. Run it again if the brand changes.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { chromePath } from './_chrome.js';
import { LOGO } from '../src/site/layout.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'src/assets');
mkdirSync(target, { recursive: true });
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const logo = LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');

const og = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f5f1e6;color:#14261d;font-family:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;display:flex;padding:64px;gap:56px;align-items:center}
.left{flex:1}
.brand{display:flex;align-items:center;gap:18px;font:700 40px ui-sans-serif,system-ui,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.01em}
.brand svg{width:64px;height:64px}
.brand b{color:#0a6245}
h1{font-size:76px;line-height:1.04;margin-top:44px;letter-spacing:-.02em}
h1 em{font-style:italic;color:#0a6245}
p{font:500 30px ui-sans-serif,system-ui,"Helvetica Neue",Arial,sans-serif;color:#40524a;margin-top:28px;line-height:1.3}
.receipt{width:380px;background:#fffdf7;border:2px solid #14261d;border-radius:18px;padding:30px 30px 24px;font:500 24px ui-monospace,"SF Mono",Menlo,Consolas,monospace;box-shadow:10px 10px 0 #e6dfcd}
.receipt div{display:flex;justify-content:space-between;padding:11px 0;border-bottom:2px dashed #d9d1bd}
.receipt div.t{border-bottom:0;border-top:3px solid #14261d;margin-top:10px;padding-top:18px;font-weight:700;font-size:30px;color:#0a6245}
.receipt small{display:block;font-size:17px;color:#6b7a72;margin-bottom:8px;text-transform:uppercase;letter-spacing:.08em}
.m{color:#a4452c}
</style></head><body>
<div class="left"><div class="brand">${logo}<span>Quanto <b>Fica</b></span></div>
<h1>Do seu salário, <em>quanto fica</em> no fim?</h1>
<p>Salário líquido, rescisão, férias e 13º com a conta explicada passo a passo.</p></div>
<div class="receipt"><small>Exemplo de conta</small><div><span>Bruto</span><span>5.000,00</span></div><div><span>INSS</span><span class="m">− 501,51</span></div><div><span>IR</span><span class="m">− 0,00</span></div><div class="t"><span>Fica</span><span>4.498,49</span></div></div>
</body></html>`;

const iconHtml = size =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0}html,body{background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${logo}</body></html>`;

const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  args: ['--disable-gpu'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  await page.setContent(og);
  writeFileSync(join(target, 'og.png'), await page.screenshot({ type: 'png' }));
  for (const [name, size] of [
    ['favicon.png', 48],
    ['apple-touch-icon.png', 180],
    ['icon-192.png', 192],
    ['icon-512.png', 512],
  ]) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(iconHtml(size));
    writeFileSync(
      join(target, name),
      await page.screenshot({ type: 'png', omitBackground: name !== 'apple-touch-icon.png' })
    );
  }
  console.log(
    `Images of ${cfg.name} generated in src/assets/: og.png, favicon.png, apple-touch-icon.png, icon-192.png, icon-512.png`
  );
} finally {
  await browser.close();
}
