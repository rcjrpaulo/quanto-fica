// Apoio do teste de ponta a ponta: placar, geração do site e gestos no navegador.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brl as brlCru } from '../../src/calc/util.js';

export const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PORTA = Number(process.env.PORTA) || 8101;
export const ORIGEM = `http://localhost:${PORTA}`;
export const cfg = JSON.parse(readFileSync(join(raiz, 'site.config.json'), 'utf8'));
export const BASE = cfg.basePath || '';
export const t26 = JSON.parse(readFileSync(join(raiz, 'data/tabelas/2026.json'), 'utf8'));
export const t27 = JSON.parse(readFileSync(join(raiz, 'data/tabelas/2027.json'), 'utf8'));
export const HOJE = '2026-12-30'; // data fixa, para o teste dar o mesmo resultado em qualquer dia

export const limpo = s =>
  String(s)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
export const brl = n => limpo(brlCru(n)); // o site usa espaço que não quebra; aqui comparamos com espaço comum
/** Placar da execução: quantas passaram e a descrição do que falhou. */
export const placar = { passou: 0, falhas: [] };
export function confere(nome, condicao, detalhe = '') {
  if (condicao) {
    placar.passou++;
    console.log('  ok  ' + nome);
  } else {
    placar.falhas.push(nome + (detalhe ? ' — ' + detalhe : ''));
    console.log('  FALHOU  ' + nome + (detalhe ? ' — ' + detalhe : ''));
  }
}
export const igual = (nome, obtido, esperado) =>
  confere(nome, limpo(obtido) === limpo(esperado), `esperado "${limpo(esperado)}", veio "${limpo(obtido)}"`);

export function gera(env = {}) {
  execFileSync(process.execPath, [join(raiz, 'scripts/build.js')], {
    cwd: raiz,
    env: { ...process.env, QF_HOJE: HOJE, ...env },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

/** Abre uma aba que registra tudo o que tenta sair do site e bloqueia (nada chega a terceiros durante o teste). */
export async function novaAba(navegador, registro) {
  const aba = await navegador.newPage();
  await aba.setRequestInterception(true);
  aba.on('request', req => {
    const u = req.url();
    if (u.startsWith('data:') || u.startsWith('about:') || u.startsWith('blob:')) return req.continue();
    if (new URL(u).origin !== ORIGEM) {
      registro.externas.push(u);
      return req.abort();
    }
    registro.internas++;
    return req.continue();
  });
  aba.on('pageerror', e => registro.erros.push('erro de JS: ' + e.message));
  aba.on('console', m => {
    if (m.type() === 'error' && !/net::ERR_FAILED|ERR_BLOCKED_BY_CLIENT|Failed to load resource/.test(m.text()))
      registro.erros.push('console: ' + m.text());
  });
  aba.on('dialog', async d => {
    registro.erros.push('abriu um diálogo (possível XSS): ' + d.message());
    await d.dismiss();
  });
  await aba.emulateTimezone('America/Sao_Paulo');
  return aba;
}

export const pronto = aba => aba.waitForSelector('#resultado[data-pronto="1"]');
export const texto = (aba, seletor) => aba.$eval(seletor, el => el.textContent);
/** Digita num campo de texto como uma pessoa faria. */
export async function digita(aba, nome, valor) {
  const sel = `form[data-calc] [name="${nome}"]`;
  await aba.focus(sel);
  await aba.$eval(sel, el => el.select());
  await aba.keyboard.press('Backspace');
  if (valor !== '') await aba.type(sel, valor);
}
/** Campos de data e de escolha: define o valor e avisa o formulário, como o navegador faz. */
export async function escolhe(aba, nome, valor) {
  await aba.$eval(
    `form[data-calc] [name="${nome}"]`,
    (el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    valor
  );
}
export const espera = ms => new Promise(r => setTimeout(r, ms));
