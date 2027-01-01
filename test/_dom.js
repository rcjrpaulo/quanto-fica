// Support for the screen tests: runs the real src/ui/app.js on a page of the site inside jsdom,
// with stand-ins for what jsdom lacks (navigation, matchMedia, clipboard, scrolling).
import { JSDOM } from 'jsdom';

let attempt = 0;

const setGlobal = (name, value) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

/** Storage that refuses everything, like the private mode of some browsers. */
export const blockedStorage = () => {
  const deny = () => {
    throw new Error('storage blocked');
  };
  return {
    getItem: deny,
    setItem: deny,
    removeItem: deny,
    key: deny,
    get length() {
      return deny();
    },
  };
};

/**
 * Opens the page and connects app.js to it.
 * o: { html, url, tables, stored (localStorage keys), cookies, local (stand-in storage), mobile, clipboard, windowOverrides, before(document), loading }
 */
export async function openPage(o) {
  const dom = new JSDOM(o.html, { url: o.url });
  const { window } = dom;
  await new Promise(ok => window.addEventListener('load', ok));
  const { document } = window;
  if (o.loading) Object.defineProperty(document, 'readyState', { value: 'loading' });
  for (const [k, v] of Object.entries(o.stored || {})) window.localStorage.setItem(k, v);
  for (const c of o.cookies || []) document.cookie = c;
  if (o.before) o.before(document);

  const calls = { assign: [], reload: 0, scrolls: [], copied: [] };
  const real = window.location;
  const location = {
    href: real.href,
    search: real.search,
    origin: real.origin,
    pathname: real.pathname,
    hostname: real.hostname,
    assign: u => calls.assign.push(u),
    reload: () => calls.reload++,
  };
  window.Element.prototype.scrollIntoView = function (options) {
    calls.scrolls.push([this.id, options]);
  };
  const navigator = {};
  if (o.clipboard)
    navigator.clipboard = {
      writeText: text => (
        calls.copied.push(text),
        o.clipboard === 'reject' ? Promise.reject(new Error('denied')) : Promise.resolve()
      ),
    };
  const localStorage = o.local || window.localStorage;
  const windowOverrides = {
    localStorage,
    sessionStorage: window.sessionStorage,
    location,
    matchMedia: () => ({ matches: !!o.mobile }),
  };
  windowOverrides.top = windowOverrides;
  windowOverrides.self = windowOverrides;
  Object.assign(windowOverrides, o.windowOverrides);

  setGlobal('window', windowOverrides);
  setGlobal('document', document);
  setGlobal('location', location);
  setGlobal('navigator', navigator);
  setGlobal('localStorage', localStorage);
  setGlobal('TABLES', o.tables);
  await import(`../src/ui/app.js?page=${++attempt}`);

  const $ = selector => document.querySelector(selector);
  const event = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true }));
  return {
    window,
    document,
    windowOverrides,
    calls,
    $,
    $$: selector => [...document.querySelectorAll(selector)],
    event,
    text: selector =>
      $(selector)
        .textContent.replace(/\u00a0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    field: name => $(`form[data-calc] [name="${name}"]`),
    /** Changes a field and fires the event the browser would fire. */
    typeInto(name, value, type = 'input') {
      const el = $(`form[data-calc] [name="${name}"]`);
      if (el.type === 'checkbox') el.checked = value;
      else el.value = value;
      event(el, type);
      return el;
    },
    click: selector => $(selector).click(),
    thirdParties: () =>
      [...document.querySelectorAll('script[src]')].map(s => s.src).filter(u => !u.startsWith(real.origin)),
  };
}
