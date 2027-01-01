// Access to localStorage, which may not exist (private mode, full quota): nothing in here throws.

/** Every key of the site starts like this: on github.io the origin is shared with other projects. */
export const PREFIX = 'qf:';
export const PRIVACY_KEY = PREFIX + 'privacy';
export const inputsKey = slug => PREFIX + 'inputs:' + slug;

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false; // storage unavailable (private mode, quota): carry on without storing
  }
}

export function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* nothing to remove */
  }
}
