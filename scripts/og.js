// Gera as imagens do site (og.png e ícones) em src/assets/, com o Chrome instalado na máquina.
// Uso: npm run og. As imagens ficam versionadas; o build só copia. Rode de novo se mudar a marca.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { caminhoDoChrome } from './_chrome.js';
import { LOGO } from '../src/site/layout.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'src/assets');
mkdirSync(destino, { recursive: true });
const cfg = JSON.parse(readFileSync(join(raiz, 'site.config.json'), 'utf8'));
const logo = LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');

const og = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f5f1e6;color:#14261d;font-family:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;display:flex;padding:64px;gap:56px;align-items:center}
.esq{flex:1}
.marca{display:flex;align-items:center;gap:18px;font:700 40px ui-sans-serif,system-ui,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.01em}
.marca svg{width:64px;height:64px}
.marca b{color:#0a6245}
h1{font-size:76px;line-height:1.04;margin-top:44px;letter-spacing:-.02em}
h1 em{font-style:italic;color:#0a6245}
p{font:500 30px ui-sans-serif,system-ui,"Helvetica Neue",Arial,sans-serif;color:#40524a;margin-top:28px;line-height:1.3}
.recibo{width:380px;background:#fffdf7;border:2px solid #14261d;border-radius:18px;padding:30px 30px 24px;font:500 24px ui-monospace,"SF Mono",Menlo,Consolas,monospace;box-shadow:10px 10px 0 #e6dfcd}
.recibo div{display:flex;justify-content:space-between;padding:11px 0;border-bottom:2px dashed #d9d1bd}
.recibo div.t{border-bottom:0;border-top:3px solid #14261d;margin-top:10px;padding-top:18px;font-weight:700;font-size:30px;color:#0a6245}
.recibo small{display:block;font-size:17px;color:#6b7a72;margin-bottom:8px;text-transform:uppercase;letter-spacing:.08em}
.m{color:#a4452c}
</style></head><body>
<div class="esq"><div class="marca">${logo}<span>Quanto <b>Fica</b></span></div>
<h1>Do seu salário, <em>quanto fica</em> no fim?</h1>
<p>Salário líquido, rescisão, férias e 13º com a conta explicada passo a passo.</p></div>
<div class="recibo"><small>Exemplo de conta</small><div><span>Bruto</span><span>5.000,00</span></div><div><span>INSS</span><span class="m">− 501,51</span></div><div><span>IR</span><span class="m">− 0,00</span></div><div class="t"><span>Fica</span><span>4.498,49</span></div></div>
</body></html>`;

const icone = lado =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0}html,body{background:transparent}svg{display:block;width:${lado}px;height:${lado}px}</style></head><body>${logo}</body></html>`;

const navegador = await puppeteer.launch({
  executablePath: caminhoDoChrome(),
  headless: true,
  args: ['--disable-gpu'],
});
try {
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  await pagina.setContent(og);
  writeFileSync(join(destino, 'og.png'), await pagina.screenshot({ type: 'png' }));
  for (const [nome, lado] of [
    ['favicon.png', 48],
    ['apple-touch-icon.png', 180],
    ['icon-192.png', 192],
    ['icon-512.png', 512],
  ]) {
    await pagina.setViewport({ width: lado, height: lado, deviceScaleFactor: 1 });
    await pagina.setContent(icone(lado));
    writeFileSync(
      join(destino, nome),
      await pagina.screenshot({ type: 'png', omitBackground: nome !== 'apple-touch-icon.png' })
    );
  }
  console.log(
    `Imagens de ${cfg.nome} geradas em src/assets/: og.png, favicon.png, apple-touch-icon.png, icon-192.png, icon-512.png`
  );
} finally {
  await navegador.close();
}
