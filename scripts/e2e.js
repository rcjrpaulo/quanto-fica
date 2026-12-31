// Teste de ponta a ponta com o Chrome instalado (puppeteer-core, sem baixar navegador).
// Uso: npm run e2e. Gera o site, sobe um servidor local na porta 8101 e confere, no navegador de verdade:
//  - as calculadoras preenchidas dão o mesmo resultado dos módulos de cálculo;
//  - NENHUMA requisição sai do site com a configuração padrão (LGPD);
//  - a CSP bloqueia script inline e entradas maliciosas não viram código (XSS);
//  - com AdSense/GA4 configurados (IDs fictícios), nada de terceiros carrega antes do aceite.
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { caminhoDoChrome } from './_chrome.js';
import { servidor } from './serve.js';
import { BASE, gera, placar, PORTA, raiz } from './e2e/apoio.js';
import { testesPadrao } from './e2e/padrao.js';
import { testesConsentimento } from './e2e/consentimento.js';

const { falhas } = placar;
let srv;
let navegador;
let codigo = 0;
try {
  console.log('Gerando o site (configuração padrão)…');
  gera();
  srv = await servidor({ pasta: join(raiz, 'dist'), basePath: BASE, porta: PORTA });
  navegador = await puppeteer.launch({
    executablePath: caminhoDoChrome(),
    headless: true,
    args: ['--disable-gpu', '--no-first-run', '--disable-extensions'],
  });
  await testesPadrao(navegador);
  await srv.fecha();
  srv = null;

  console.log('\nGerando o site de teste com anúncios e estatísticas configurados (IDs fictícios)…');
  gera({ QF_CONFIG: 'test/fixtures/config-consentimento.json', QF_DIST: 'dist-teste' });
  srv = await servidor({ pasta: join(raiz, 'dist-teste'), basePath: BASE, porta: PORTA });
  await testesConsentimento(navegador);
} catch (e) {
  falhas.push('erro inesperado: ' + (e && e.stack ? e.stack : e));
} finally {
  if (navegador) await navegador.close();
  if (srv) await srv.fecha();
}
console.log(`\n${placar.passou} verificações passaram, ${falhas.length} falharam.`);
if (falhas.length) {
  for (const f of falhas) console.error(' - ' + f);
  codigo = 1;
}
process.exit(codigo);
