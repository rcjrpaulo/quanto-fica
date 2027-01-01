// Security in the site generation: validates the configuration, builds the Content-Security-Policy,
// the _headers file (for hosts that accept headers) and security.txt.
import { isValidAdsenseId, isValidGa4Id } from '../ui/safe.js';

const RE_BASE_URL = /^https:\/\/[a-z0-9.-]+(\/[a-z0-9._~-]+)*\/?$/;
const RE_BASE_PATH = /^(\/[a-z0-9._~-]+)*$/;
const RE_EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i;

/** Only accepts a well-formed https address (used in affiliate and source links). */
export function isHttpsUrl(u) {
  if (typeof u !== 'string' || u.length > 500) return false;
  let x;
  try {
    x = new URL(u);
  } catch {
    return false;
  }
  return x.protocol === 'https:' && !x.username && !x.password;
}

const text = v => typeof v === 'string';

/** Simple fields: [is the value right?, error message]. The optional ones are only checked when filled in. */
function fieldErrors(cfg) {
  const baseUrlOk = text(cfg.baseUrl) && RE_BASE_URL.test(cfg.baseUrl);
  const samePath = () => new URL(cfg.baseUrl).pathname.replace(/\/$/, '') === cfg.basePath;
  const rules = [
    [text(cfg.name) && cfg.name.trim() && !/[<>]/.test(cfg.name), 'name: required text, without < or >'],
    [
      baseUrlOk,
      'baseUrl: must start with https:// and have only lowercase letters, numbers, dots, hyphens and slashes',
    ],
    [text(cfg.basePath) && RE_BASE_PATH.test(cfg.basePath), 'basePath: empty or in the format /folder'],
    [!baseUrlOk || !text(cfg.basePath) || samePath(), 'basePath must be equal to the path of baseUrl'],
    [!cfg.contactEmail || (text(cfg.contactEmail) && RE_EMAIL.test(cfg.contactEmail)), 'contactEmail: invalid e-mail'],
    [
      !cfg.adsenseClient || isValidAdsenseId(cfg.adsenseClient),
      'adsenseClient: expected format ca-pub-0000000000000000',
    ],
    [!cfg.ga4Id || isValidGa4Id(cfg.ga4Id), 'ga4Id: expected format G-XXXXXXXXXX'],
    [!cfg.pixKey || isValidPix(cfg.pixKey), 'pixKey: text of up to 140 characters'],
  ];
  return rules.filter(([valid]) => !valid).map(([, message]) => message);
}

function isValidPix(key) {
  // eslint-disable-next-line no-control-regex -- refusing control characters is the goal
  return text(key) && key.length <= 140 && !/[\u0000-\u001f<>]/.test(key);
}

/** Lists of ad slots and affiliates, checked item by item. */
function listErrors(cfg) {
  const errors = [];
  for (const [k, v] of Object.entries(cfg.adsenseSlots || {}))
    if (!/^\d{4,20}$/.test(String(v))) errors.push(`adsenseSlots.${k}: only digits`);
  for (const [k, a] of Object.entries(cfg.affiliates || {})) {
    if (!a || typeof a !== 'object')
      errors.push(`affiliates.${k}: must be an object { label, url, description, pages }`);
    else if (!isHttpsUrl(a.url)) errors.push(`affiliates.${k}.url: only https:// addresses`);
  }
  return errors;
}

/** Checks site.config.json. Throws an error with the list of what is wrong; returns warnings (they do not stop the build). */
export function validateConfig(cfg) {
  const errors = [...fieldErrors(cfg), ...listErrors(cfg)];
  if (errors.length) throw new Error('invalid site.config.json:\n - ' + errors.join('\n - '));
  const warnings = [];
  if (!cfg.contactEmail) {
    warnings.push(
      'contactEmail is empty. The Privacy Policy is left without a contact channel for the data controller (LGPD, art. 41) and security.txt is not generated.'
    );
    if (cfg.adsenseClient || cfg.ga4Id)
      warnings.push(
        'Do NOT publish with ads or analytics on without filling in contactEmail: the LGPD requires a channel for people to exercise their rights.'
      );
  }
  return warnings;
}

/** CSP directives according to the configuration. Without AdSense/GA4, nothing outside our own origin is allowed. */
export function cspDirectives(cfg) {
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
    // AdSense writes styles straight into the ad blocks; that is the only reason why inline STYLE is allowed when it is on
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

const join = d =>
  Object.entries(d)
    .map(([k, v]) => `${k} ${[...new Set(v)].join(' ')}`)
    .join('; ');

/** CSP for the <meta http-equiv> tag (frame-ancestors does not work in a meta, so it is only in _headers). */
export function buildCsp(cfg) {
  return join(cspDirectives(cfg));
}

/** Contents of the _headers file (Cloudflare Pages / Netlify). GitHub Pages ignores this file. */
export function headersFile(cfg) {
  const csp = join({ ...cspDirectives(cfg), 'frame-ancestors': ["'none'"] }) + '; upgrade-insecure-requests';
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

/** security.txt (RFC 9116). It only exists when there is a contact e-mail. The expiry is renewed on every build. */
export function securityTxt(cfg, today, abs) {
  if (!cfg.contactEmail) return '';
  const expires = new Date(
    Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + 6, Number(today.slice(8, 10)))
  );
  return `Contact: mailto:${cfg.contactEmail}\nExpires: ${expires.toISOString().replace(/\.\d+Z$/, 'Z')}\nPreferred-Languages: pt-BR, en\nCanonical: ${abs('/.well-known/security.txt')}\n`;
}
