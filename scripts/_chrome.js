// Acha o Chrome instalado na máquina (não baixamos navegador). CHROME_PATH tem prioridade.
import { existsSync } from 'node:fs';

export function caminhoDoChrome() {
  const candidatos = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  const achado = candidatos.find((c) => existsSync(c));
  if (!achado) throw new Error('Chrome não encontrado. Informe o caminho na variável CHROME_PATH.');
  return achado;
}
