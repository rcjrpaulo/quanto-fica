// Privacy preferences: ads and analytics only exist if configured, and only load after the
// "yes". No third-party script is loaded without the person accepting it.
import { siteKeys, serializeConsent, isValidAdsenseId, isValidGa4Id } from './safe.js';
import { loadConsent } from './legacy-storage.js';
import { PREFIX, PRIVACY_KEY, writeStorage } from './storage.js';

function configuredServices() {
  const d = document.documentElement.dataset;
  return { ads: isValidAdsenseId(d.ads) ? d.ads : '', ga: isValidGa4Id(d.ga) ? d.ga : '' };
}

function loadScript(src, attrs) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  for (const k of Object.keys(attrs || {})) s.setAttribute(k, attrs[k]);
  document.head.appendChild(s);
}

/** Loads what was accepted and tells whether it loaded anything. Without any consent it does nothing: no request leaves the site. */
function enableServices(choice) {
  const cfg = configuredServices();
  const wantsAds = !!cfg.ads && choice.ads;
  const wantsGa = !!cfg.ga && choice.analytics;
  if (!wantsAds && !wantsGa) return false;
  // Consent Mode v2: everything denied by default; only what was accepted is granted, before any Google script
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
    ad_storage: wantsAds ? 'granted' : 'denied',
    ad_user_data: wantsAds ? 'granted' : 'denied',
    ad_personalization: wantsAds ? 'granted' : 'denied',
    analytics_storage: wantsGa ? 'granted' : 'denied',
  });
  if (wantsGa) {
    window.gtag('js', new Date());
    window.gtag('config', cfg.ga);
    loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga));
  }
  if (wantsAds) {
    window.adsbygoogle = window.adsbygoogle || [];
    loadScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.ads), {
      crossorigin: 'anonymous',
    });
    document.querySelectorAll('ins.adsbygoogle').forEach(() => {
      try {
        window.adsbygoogle.push({});
      } catch {
        /* ad blocker */
      }
    });
  }
  return true;
}

/** Erases the cookies that the Google services may have created on this domain (when revoking or erasing data). */
function eraseThirdPartyCookies() {
  const names = document.cookie
    .split(';')
    .map(c => c.split('=')[0].trim())
    .filter(n => /^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC)/.test(n));
  for (const n of names) {
    document.cookie = n + '=; Max-Age=0; path=/';
    document.cookie = n + '=; Max-Age=0; path=/; domain=' + location.hostname;
  }
}

/** Checks the boxes of every privacy form on the page according to the choice (null = nothing checked). */
function markChoiceInForms(forms, choice) {
  for (const f of forms) {
    if (f.elements.ads) f.elements.ads.checked = !!(choice && choice.ads);
    if (f.elements.analytics) f.elements.analytics.checked = !!(choice && choice.analytics);
  }
}

/** Removes from the device everything this site stored (inputs and privacy choice). Returns how many keys were removed. */
function eraseStored() {
  let erased = 0;
  for (const area of ['localStorage', 'sessionStorage']) {
    try {
      const keys = [];
      for (let i = 0; i < window[area].length; i++) keys.push(window[area].key(i));
      for (const k of siteKeys(keys, PREFIX)) {
        window[area].removeItem(k);
        erased++;
      }
    } catch {
      /* storage unavailable */
    }
  }
  return erased;
}

export function initPrivacy() {
  const cfg = configuredServices();
  const hasService = !!cfg.ads || !!cfg.ga;
  const banner = document.getElementById('consent');
  const forms = Array.from(document.querySelectorAll('[data-privacy]'));
  const current = hasService ? loadConsent() : null;

  const markChoice = choice => markChoiceInForms(forms, choice);
  let servicesEnabled = false;

  const decide = (choice, form) => {
    const previous = loadConsent();
    writeStorage(PRIVACY_KEY, serializeConsent(choice));
    markChoice(choice);
    if (banner) banner.hidden = true;
    const statusText = form.querySelector('[data-privacy-status]');
    if (statusText) statusText.textContent = 'Escolha guardada neste aparelho.';
    const revoked = previous && ((previous.ads && !choice.ads) || (previous.analytics && !choice.analytics));
    if (revoked || servicesEnabled) {
      // a script cannot be "unloaded": erase the cookies and reload the page without it
      eraseThirdPartyCookies();
      location.reload();
      return;
    }
    servicesEnabled = enableServices(choice);
  };

  for (const f of forms) {
    f.addEventListener('submit', ev => ev.preventDefault());
    f.addEventListener('click', ev => {
      const { action } = ev.target.dataset;
      if (action === 'reject') decide({ ads: false, analytics: false }, f);
      else if (action === 'accept') decide({ ads: !!cfg.ads, analytics: !!cfg.ga }, f);
      else if (action === 'save')
        decide(
          {
            ads: !!(f.elements.ads && f.elements.ads.checked),
            analytics: !!(f.elements.analytics && f.elements.analytics.checked),
          },
          f
        );
    });
  }

  if (hasService) {
    markChoice(current);
    if (current) servicesEnabled = enableServices(current);
    else if (banner) banner.hidden = false;
  }

  // "Apagar meus dados deste aparelho" (erase my data): removes everything the site stored (inputs and privacy choice)
  for (const b of document.querySelectorAll('[data-erase-data]')) {
    b.addEventListener('click', () => {
      const erased = eraseStored();
      eraseThirdPartyCookies();
      const statusText = document.querySelector('[data-erase-status]');
      if (statusText)
        statusText.textContent = erased
          ? 'Pronto: os dados guardados por este site neste aparelho foram apagados.'
          : 'Não havia dados deste site guardados neste aparelho.';
      markChoice(null);
      if (hasService && servicesEnabled) location.reload();
      else if (hasService && banner) banner.hidden = false;
    });
  }
}
