// Migration of what older versions of the site stored on the device, when keys and fields had Portuguese names:
//
//   qf:<slug>       {"bruto":"3.000,00","dependentes":"2"}        ->  qf:inputs:<slug>  {"gross":"3.000,00","dependents":"2"}
//   qf:privacidade  {"v":1,"anuncios":true,"estatisticas":false}  ->  qf:privacy        {"v":2,"ads":true,"analytics":false}
//
// The old key is only removed after the new one was written. If the browser refuses the writing, the old content is
// still honored on that visit and the migration is tried again on the next one. Running it twice changes nothing.
import { parseConsent, parseLegacyConsent, parseLegacyInputs, parseStored, serializeConsent } from './safe.js';
import { inputsKey, PREFIX, PRIVACY_KEY, readStorage, removeStorage, writeStorage } from './storage.js';

const LEGACY_PRIVACY_KEY = PREFIX + 'privacidade';
const legacyInputsKey = slug => PREFIX + slug;

/** Text in the new format, moving it from the old key when there is one. `convert` returns null for an unusable text. */
function migrate(oldKey, newKey, convert) {
  const stored = readStorage(newKey);
  const old = readStorage(oldKey);
  if (old === null) return stored;
  const text = stored === null ? convert(old) : stored;
  if (stored !== null || (text !== null && writeStorage(newKey, text))) removeStorage(oldKey);
  return text;
}

/** Inputs kept for a calculator, already validated. */
export function loadInputs(slug, def) {
  const convert = old => JSON.stringify(parseLegacyInputs(old, def));
  return parseStored(migrate(legacyInputsKey(slug), inputsKey(slug), convert), def);
}

/** Forgets the inputs of a calculator, in the two formats. */
export function removeInputs(slug) {
  removeStorage(inputsKey(slug));
  removeStorage(legacyInputsKey(slug));
}

/** Privacy choice kept on the device, or null. */
export function loadConsent() {
  const convert = old => {
    const choice = parseLegacyConsent(old);
    return choice && serializeConsent(choice);
  };
  return parseConsent(migrate(LEGACY_PRIVACY_KEY, PRIVACY_KEY, convert));
}
