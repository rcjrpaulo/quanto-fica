// Apoio dos testes de tela: roda o src/ui/app.js de verdade sobre uma página do site dentro do jsdom,
// com dublês do que o jsdom não tem (navegação, matchMedia, área de transferência, rolagem).
import { JSDOM } from 'jsdom';

let vez = 0;

const global_ = (nome, valor) =>
  Object.defineProperty(globalThis, nome, { value: valor, configurable: true, writable: true });

/** Armazenamento que recusa tudo, como no modo privado de alguns navegadores. */
export const armazenamentoBloqueado = () => {
  const nega = () => {
    throw new Error('armazenamento bloqueado');
  };
  return {
    getItem: nega,
    setItem: nega,
    removeItem: nega,
    key: nega,
    get length() {
      return nega();
    },
  };
};

/**
 * Abre a página e liga o app.js nela.
 * o: { html, url, tabelas, salvo (chaves do localStorage), cookies, local (armazenamento dublê), celular, clipboard, janela, antes(document), carregando }
 */
export async function abre(o) {
  const dom = new JSDOM(o.html, { url: o.url });
  const { window } = dom;
  await new Promise(ok => window.addEventListener('load', ok));
  const { document } = window;
  if (o.carregando) Object.defineProperty(document, 'readyState', { value: 'loading' });
  for (const [k, v] of Object.entries(o.salvo || {})) window.localStorage.setItem(k, v);
  for (const c of o.cookies || []) document.cookie = c;
  if (o.antes) o.antes(document);

  const chamadas = { assign: [], reload: 0, rolagem: [], copiado: [] };
  const real = window.location;
  const location = {
    href: real.href,
    search: real.search,
    origin: real.origin,
    pathname: real.pathname,
    hostname: real.hostname,
    assign: u => chamadas.assign.push(u),
    reload: () => chamadas.reload++,
  };
  window.Element.prototype.scrollIntoView = function (opcoes) {
    chamadas.rolagem.push([this.id, opcoes]);
  };
  const navigator = {};
  if (o.clipboard)
    navigator.clipboard = {
      writeText: texto => (
        chamadas.copiado.push(texto),
        o.clipboard === 'recusa' ? Promise.reject(new Error('negado')) : Promise.resolve()
      ),
    };
  const localStorage = o.local || window.localStorage;
  const janela = {
    localStorage,
    sessionStorage: window.sessionStorage,
    location,
    matchMedia: () => ({ matches: !!o.celular }),
  };
  janela.top = janela;
  janela.self = janela;
  Object.assign(janela, o.janela);

  global_('window', janela);
  global_('document', document);
  global_('location', location);
  global_('navigator', navigator);
  global_('localStorage', localStorage);
  global_('TABELAS', o.tabelas);
  await import(`../src/ui/app.js?pagina=${++vez}`);

  const $ = seletor => document.querySelector(seletor);
  const evento = (el, tipo) => el.dispatchEvent(new window.Event(tipo, { bubbles: true, cancelable: true }));
  return {
    window,
    document,
    janela,
    chamadas,
    $,
    $$: seletor => [...document.querySelectorAll(seletor)],
    evento,
    texto: seletor =>
      $(seletor)
        .textContent.replace(/\u00a0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    campo: nome => $(`form[data-calc] [name="${nome}"]`),
    /** Muda um campo e dispara o evento que o navegador dispararia. */
    digita(nome, valor, tipo = 'input') {
      const el = $(`form[data-calc] [name="${nome}"]`);
      if (el.type === 'checkbox') el.checked = valor;
      else el.value = valor;
      evento(el, tipo);
      return el;
    },
    clica: seletor => $(seletor).click(),
    terceiros: () =>
      [...document.querySelectorAll('script[src]')].map(s => s.src).filter(u => !u.startsWith(real.origin)),
  };
}
