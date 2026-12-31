// Preferências de privacidade: anúncios e estatísticas só existem se configurados, e só carregam depois do
// "sim". Nenhum script de terceiros é carregado sem a pessoa aceitar.
import { chavesDoSite, gravaConsentimento, idAdsenseValido, idGa4Valido, leConsentimento } from './seguro.js';
import { busca, guarda, PREFIXO } from './guardado.js';

const CHAVE_PRIVACIDADE = PREFIXO + 'privacidade';

function servicosConfigurados() {
  const d = document.documentElement.dataset;
  return { ads: idAdsenseValido(d.ads) ? d.ads : '', ga: idGa4Valido(d.ga) ? d.ga : '' };
}

function carregaScript(src, attrs) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  for (const k of Object.keys(attrs || {})) s.setAttribute(k, attrs[k]);
  document.head.appendChild(s);
}

/** Carrega o que foi aceito e diz se carregou algo. Sem nenhum aceite, não faz nada: nenhuma requisição sai do site. */
function ligaServicos(escolha) {
  const cfg = servicosConfigurados();
  const querAds = !!cfg.ads && escolha.anuncios;
  const querGa = !!cfg.ga && escolha.estatisticas;
  if (!querAds && !querGa) return false;
  // Consent Mode v2: tudo negado por padrão; só o que foi aceito é liberado, antes de qualquer script do Google
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  window.gtag('consent', 'update', {
    ad_storage: querAds ? 'granted' : 'denied',
    ad_user_data: querAds ? 'granted' : 'denied',
    ad_personalization: querAds ? 'granted' : 'denied',
    analytics_storage: querGa ? 'granted' : 'denied',
  });
  if (querGa) {
    window.gtag('js', new Date());
    window.gtag('config', cfg.ga);
    carregaScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga));
  }
  if (querAds) {
    window.adsbygoogle = window.adsbygoogle || [];
    carregaScript(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.ads),
      { crossorigin: 'anonymous' }
    );
    document.querySelectorAll('ins.adsbygoogle').forEach(() => {
      try {
        window.adsbygoogle.push({});
      } catch {
        /* bloqueador de anúncios */
      }
    });
  }
  return true;
}

/** Apaga os cookies que os serviços do Google possam ter criado neste domínio (ao revogar ou apagar dados). */
function apagaCookiesDeTerceiros() {
  const nomes = document.cookie
    .split(';')
    .map(c => c.split('=')[0].trim())
    .filter(n => /^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC)/.test(n));
  for (const n of nomes) {
    document.cookie = n + '=; Max-Age=0; path=/';
    document.cookie = n + '=; Max-Age=0; path=/; domain=' + location.hostname;
  }
}

/** Marca as caixas de todos os formulários de privacidade da página conforme a escolha (null = nada marcado). */
function marcaEscolha(formularios, escolha) {
  for (const f of formularios) {
    if (f.elements.anuncios) f.elements.anuncios.checked = !!(escolha && escolha.anuncios);
    if (f.elements.estatisticas) f.elements.estatisticas.checked = !!(escolha && escolha.estatisticas);
  }
}

/** Remove do aparelho tudo o que este site guardou (cálculos e escolha de privacidade). Devolve quantas chaves saíram. */
function apagaGuardados() {
  let apagados = 0;
  for (const area of ['localStorage', 'sessionStorage']) {
    try {
      const chaves = [];
      for (let i = 0; i < window[area].length; i++) chaves.push(window[area].key(i));
      for (const k of chavesDoSite(chaves, PREFIXO)) {
        window[area].removeItem(k);
        apagados++;
      }
    } catch {
      /* armazenamento indisponível */
    }
  }
  return apagados;
}

export function iniciaPrivacidade() {
  const cfg = servicosConfigurados();
  const temServico = !!cfg.ads || !!cfg.ga;
  const faixa = document.getElementById('consentimento');
  const formularios = Array.from(document.querySelectorAll('[data-privacidade]'));
  const atual = temServico ? leConsentimento(busca(CHAVE_PRIVACIDADE)) : null;

  const marca = escolha => marcaEscolha(formularios, escolha);
  let servicosLigados = false;

  const decide = (escolha, form) => {
    const antes = leConsentimento(busca(CHAVE_PRIVACIDADE));
    guarda(CHAVE_PRIVACIDADE, gravaConsentimento(escolha));
    marca(escolha);
    if (faixa) faixa.hidden = true;
    const aviso = form.querySelector('[data-privacidade-status]');
    if (aviso) aviso.textContent = 'Escolha guardada neste aparelho.';
    const revogou = antes && ((antes.anuncios && !escolha.anuncios) || (antes.estatisticas && !escolha.estatisticas));
    if (revogou || servicosLigados) {
      // não dá para "descarregar" um script: apaga os cookies e recarrega a página sem ele
      apagaCookiesDeTerceiros();
      location.reload();
      return;
    }
    servicosLigados = ligaServicos(escolha);
  };

  for (const f of formularios) {
    f.addEventListener('submit', ev => ev.preventDefault());
    f.addEventListener('click', ev => {
      const { acao } = ev.target.dataset;
      if (acao === 'recusar') decide({ anuncios: false, estatisticas: false }, f);
      else if (acao === 'aceitar') decide({ anuncios: !!cfg.ads, estatisticas: !!cfg.ga }, f);
      else if (acao === 'salvar')
        decide(
          {
            anuncios: !!(f.elements.anuncios && f.elements.anuncios.checked),
            estatisticas: !!(f.elements.estatisticas && f.elements.estatisticas.checked),
          },
          f
        );
    });
  }

  if (temServico) {
    marca(atual);
    if (atual) servicosLigados = ligaServicos(atual);
    else if (faixa) faixa.hidden = false;
  }

  // "Apagar meus dados deste aparelho": remove tudo o que o site guardou (cálculos e escolha de privacidade)
  for (const b of document.querySelectorAll('[data-apagar-dados]')) {
    b.addEventListener('click', () => {
      const apagados = apagaGuardados();
      apagaCookiesDeTerceiros();
      const aviso = document.querySelector('[data-apagar-status]');
      if (aviso)
        aviso.textContent = apagados
          ? 'Pronto: os dados guardados por este site neste aparelho foram apagados.'
          : 'Não havia dados deste site guardados neste aparelho.';
      marca(null);
      if (temServico && servicosLigados) location.reload();
      else if (temServico && faixa) faixa.hidden = false;
    });
  }
}
