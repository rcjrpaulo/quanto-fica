// Segurança na geração do site: valida a configuração, monta a Content-Security-Policy,
// o arquivo _headers (para hospedagens que aceitam cabeçalhos) e o security.txt.
import { idAdsenseValido, idGa4Valido } from '../ui/seguro.js';

const RE_BASE_URL = /^https:\/\/[a-z0-9.-]+(\/[a-z0-9._~-]+)*\/?$/;
const RE_BASE_PATH = /^(\/[a-z0-9._~-]+)*$/;
const RE_EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i;

/** Só aceita endereço https bem formado (usado em links de afiliado e de fontes). */
export function urlHttps(u) {
  if (typeof u !== 'string' || u.length > 500) return false;
  let x;
  try {
    x = new URL(u);
  } catch {
    return false;
  }
  return x.protocol === 'https:' && !x.username && !x.password;
}

const texto = v => typeof v === 'string';

/** Campos simples: [o valor está certo?, mensagem de erro]. Os opcionais só são conferidos quando preenchidos. */
function errosDosCampos(cfg) {
  const baseUrlOk = texto(cfg.baseUrl) && RE_BASE_URL.test(cfg.baseUrl);
  const caminhosIguais = () => new URL(cfg.baseUrl).pathname.replace(/\/$/, '') === cfg.basePath;
  const regras = [
    [texto(cfg.nome) && cfg.nome.trim() && !/[<>]/.test(cfg.nome), 'nome: texto obrigatório, sem < ou >'],
    [baseUrlOk, 'baseUrl: precisa começar com https:// e ter só letras minúsculas, números, ponto, hífen e barras'],
    [texto(cfg.basePath) && RE_BASE_PATH.test(cfg.basePath), 'basePath: vazio ou no formato /pasta'],
    [!baseUrlOk || !texto(cfg.basePath) || caminhosIguais(), 'basePath precisa ser igual ao caminho de baseUrl'],
    [
      !cfg.emailContato || (texto(cfg.emailContato) && RE_EMAIL.test(cfg.emailContato)),
      'emailContato: e-mail inválido',
    ],
    [
      !cfg.adsenseClient || idAdsenseValido(cfg.adsenseClient),
      'adsenseClient: formato esperado ca-pub-0000000000000000',
    ],
    [!cfg.ga4Id || idGa4Valido(cfg.ga4Id), 'ga4Id: formato esperado G-XXXXXXXXXX'],
    [!cfg.pixChave || pixValido(cfg.pixChave), 'pixChave: texto de até 140 caracteres'],
  ];
  return regras.filter(([certo]) => !certo).map(([, mensagem]) => mensagem);
}

function pixValido(chave) {
  // eslint-disable-next-line no-control-regex -- recusar caractere de controle é o objetivo
  return texto(chave) && chave.length <= 140 && !/[\u0000-\u001f<>]/.test(chave);
}

/** Listas de blocos de anúncio e de afiliados, conferidas item a item. */
function errosDasListas(cfg) {
  const erros = [];
  for (const [k, v] of Object.entries(cfg.adsenseSlots || {}))
    if (!/^\d{4,20}$/.test(String(v))) erros.push(`adsenseSlots.${k}: só números`);
  for (const [k, a] of Object.entries(cfg.afiliados || {})) {
    if (!a || typeof a !== 'object')
      erros.push(`afiliados.${k}: precisa ser um objeto { rotulo, url, descricao, paginas }`);
    else if (!urlHttps(a.url)) erros.push(`afiliados.${k}.url: só endereço https://`);
  }
  return erros;
}

/** Confere site.config.json. Lança erro com a lista do que está errado; devolve avisos (não impedem o build). */
export function validaConfig(cfg) {
  const erros = [...errosDosCampos(cfg), ...errosDasListas(cfg)];
  if (erros.length) throw new Error('site.config.json inválido:\n - ' + erros.join('\n - '));
  const avisos = [];
  if (!cfg.emailContato) {
    avisos.push(
      'emailContato está vazio. A Política de Privacidade fica sem canal de contato do controlador (LGPD, art. 41) e o security.txt não é gerado.'
    );
    if (cfg.adsenseClient || cfg.ga4Id)
      avisos.push(
        'NÃO publique com anúncios ou estatísticas ligados sem preencher emailContato: a LGPD exige um canal para o titular exercer seus direitos.'
      );
  }
  return avisos;
}

/** Diretivas da CSP conforme a configuração. Sem AdSense/GA4, nada fora da própria origem é permitido. */
export function diretivasCsp(cfg) {
  const d = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  const frames = [];
  if (cfg.ga4Id) {
    d['script-src'].push('https://www.googletagmanager.com');
    d['connect-src'].push(
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
      'https://*.googletagmanager.com'
    );
    d['img-src'].push('https://*.google-analytics.com', 'https://*.googletagmanager.com');
  }
  if (cfg.adsenseClient) {
    d['script-src'].push(
      'https://pagead2.googlesyndication.com',
      'https://*.googlesyndication.com',
      'https://*.doubleclick.net',
      'https://*.google.com',
      'https://*.adtrafficquality.google'
    );
    d['connect-src'].push(
      'https://*.googlesyndication.com',
      'https://*.doubleclick.net',
      'https://*.google.com',
      'https://*.adtrafficquality.google'
    );
    d['img-src'].push('https:');
    // o AdSense escreve estilos direto nos blocos de anúncio; só por isso o inline de ESTILO é liberado quando ele está ligado
    d['style-src'].push("'unsafe-inline'");
    frames.push(
      'https://googleads.g.doubleclick.net',
      'https://tpc.googlesyndication.com',
      'https://*.googlesyndication.com',
      'https://*.doubleclick.net',
      'https://*.google.com'
    );
  }
  if (frames.length) d['frame-src'] = frames;
  return d;
}

const junta = d =>
  Object.entries(d)
    .map(([k, v]) => `${k} ${[...new Set(v)].join(' ')}`)
    .join('; ');

/** CSP para a tag <meta http-equiv> (frame-ancestors não funciona em meta, por isso fica só no _headers). */
export function montaCsp(cfg) {
  return junta(diretivasCsp(cfg));
}

/** Conteúdo do arquivo _headers (Cloudflare Pages / Netlify). O GitHub Pages ignora este arquivo. */
export function arquivoHeaders(cfg) {
  const csp = junta({ ...diretivasCsp(cfg), 'frame-ancestors': ["'none'"] }) + '; upgrade-insecure-requests';
  return `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=(), browsing-topics=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin
`;
}

/** security.txt (RFC 9116). Só existe quando há e-mail de contato. A validade é renovada a cada build. */
export function securityTxt(cfg, hoje, abs) {
  if (!cfg.emailContato) return '';
  const expira = new Date(
    Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1 + 6, Number(hoje.slice(8, 10)))
  );
  return `Contact: mailto:${cfg.emailContato}\nExpires: ${expira.toISOString().replace(/\.\d+Z$/, 'Z')}\nPreferred-Languages: pt-BR, en\nCanonical: ${abs('/.well-known/security.txt')}\n`;
}
