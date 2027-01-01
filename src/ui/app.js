// Entry point of the browser code: wires up the calculators, the search and the privacy preferences.
import { initCalculator } from './form.js';
import { initPrivacy } from './privacy.js';

function initSearch() {
  const field = document.querySelector('[data-filter]');
  if (!field) return;
  const items = Array.from(document.querySelectorAll('[data-search]'));
  const emptyMessage = document.getElementById('search-empty');
  const clean = s =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  field.addEventListener('input', () => {
    const terms = clean(field.value.slice(0, 80)).split(/\s+/).filter(Boolean);
    let visibleCount = 0;
    for (const el of items) {
      const ok = terms.every(x => clean(el.dataset.search).includes(x));
      el.hidden = !ok;
      if (ok) visibleCount++;
    }
    for (const group of document.querySelectorAll('[data-group]'))
      group.hidden = !group.querySelector('[data-search]:not([hidden])');
    if (emptyMessage) emptyMessage.hidden = visibleCount > 0;
  });
}

/** If another site puts this page inside a frame (iframe), break out of it or hide the content. */
function preventFraming() {
  if (window.top === window.self) return;
  try {
    if (window.top.location.origin === window.self.location.origin) return;
  } catch {
    /* different origin: carry on to the block */
  }
  document.documentElement.hidden = true;
  try {
    window.top.location = window.self.location.href;
  } catch {
    /* the browser prevented the exit: the content stays hidden */
  }
}

function init() {
  preventFraming();
  document.querySelectorAll('form[data-calc]').forEach(initCalculator);
  initSearch();
  initPrivacy();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
