// Barreira de entrada: tudo o que vem de fora do código (endereço da página, localStorage) passa por aqui
// antes de ser usado. Nada daqui devolve HTML; devolve só texto curto e validado, número, data ou booleano.

const TAMANHO_MAXIMO_SALVO = 4096;
const RE_NUMERO = /^-?[\d.,\s]{1,24}$/;
const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_ANO = /^\d{4}$/;
const VERDADEIROS = ['1', 'true', 'on'];
const FALSOS = ['0', 'false', 'off', ''];

const temChave = (obj, chave) => Object.prototype.hasOwnProperty.call(obj, chave);

/** Data AAAA-MM-DD que existe no calendário (2026-02-30 não passa). */
export function dataValida(texto) {
  const m = RE_DATA.exec(String(texto));
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 1950 || a > 2100 || me < 1 || me > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(a, me, 0)).getUTCDate();
}

function caixaSegura(bruto) {
  if (bruto === true || bruto === false) return bruto;
  const s = String(bruto).toLowerCase();
  if (VERDADEIROS.includes(s)) return true;
  if (FALSOS.includes(s)) return false;
  return undefined;
}

const formatoNumerico = s => s === '' || RE_NUMERO.test(s);

/** Formato aceito em cada tipo de campo de texto. Tipo fora desta lista é sempre recusado. */
const FORMATOS = {
  dinheiro: formatoNumerico,
  numero: formatoNumerico,
  inteiro: formatoNumerico,
  percentual: formatoNumerico,
  data: s => s === '' || dataValida(s),
  select: (s, campo) => (campo.opcoes || []).some(o => o.valor === s),
};

/** Valida um valor cru para um campo da calculadora. Devolve o valor aceito ou undefined (descartado). */
export function valorSeguro(campo, bruto) {
  if (bruto === undefined || bruto === null) return undefined;
  if (campo.tipo === 'checkbox') return caixaSegura(bruto);
  if (typeof bruto !== 'string' && typeof bruto !== 'number') return undefined;
  const s = String(bruto).trim();
  if (s.length > 40 || !temChave(FORMATOS, campo.tipo)) return undefined;
  return FORMATOS[campo.tipo](s, campo) ? s : undefined;
}

/**
 * Filtra um objeto vindo de fora: só ficam os campos declarados na calculadora, com valor válido.
 * `ler(nome)` devolve o valor cru daquele campo (ou undefined). O resultado não tem protótipo.
 */
export function valoresSeguros(def, ler) {
  const limpo = Object.create(null);
  for (const campo of def.campos) {
    let bruto;
    try {
      bruto = ler(campo.nome);
    } catch {
      bruto = undefined;
    }
    const v = valorSeguro(campo, bruto);
    if (v !== undefined) limpo[campo.nome] = v;
  }
  return limpo;
}

/** Lê o texto guardado em localStorage para uma calculadora. Qualquer coisa fora do esperado vira {}. */
export function leSalvo(texto, def) {
  if (typeof texto !== 'string' || texto.length > TAMANHO_MAXIMO_SALVO) return Object.create(null);
  let obj;
  try {
    obj = JSON.parse(texto);
  } catch {
    return Object.create(null);
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return Object.create(null);
  return valoresSeguros(def, nome => (temChave(obj, nome) ? obj[nome] : undefined));
}

/** Lê os parâmetros do endereço (?bruto=5000&ano=2027) para uma calculadora. */
export function leEndereco(busca, def) {
  let q;
  try {
    q = new URLSearchParams(String(busca).slice(0, 2000));
  } catch {
    return Object.create(null);
  }
  return valoresSeguros(def, nome => (q.has(nome) ? q.get(nome) : undefined));
}

/** Ano pedido no endereço: só vale se for um dos anos com tabela. Senão, devolve o padrão. */
export function anoSeguro(valor, tabelas, padrao) {
  const s = String(valor === null || valor === undefined ? '' : valor);
  return RE_ANO.test(s) && temChave(tabelas, s) ? s : String(padrao);
}

/** Escolha de privacidade guardada no aparelho: { anuncios, estatisticas } ou null se não houver/for inválida. */
export function leConsentimento(texto) {
  if (typeof texto !== 'string' || texto.length > 200) return null;
  let obj;
  try {
    obj = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  if (obj.v !== 1 || typeof obj.anuncios !== 'boolean' || typeof obj.estatisticas !== 'boolean') return null;
  return { anuncios: obj.anuncios, estatisticas: obj.estatisticas };
}

export function gravaConsentimento(escolha) {
  return JSON.stringify({ v: 1, anuncios: escolha.anuncios === true, estatisticas: escolha.estatisticas === true });
}

/** Identificadores do Google vindos da configuração: só passam no formato esperado. */
export function idAdsenseValido(id) {
  return typeof id === 'string' && /^ca-pub-\d{10,20}$/.test(id);
}

export function idGa4Valido(id) {
  return typeof id === 'string' && /^G-[A-Z0-9]{4,20}$/.test(id);
}

/** Chaves de localStorage que pertencem a este site (todas começam com o prefixo). */
export function chavesDoSite(chaves, prefixo) {
  return chaves.filter(k => typeof k === 'string' && k.indexOf(prefixo) === 0);
}
