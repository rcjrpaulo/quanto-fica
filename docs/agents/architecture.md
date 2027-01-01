# Architecture

The same calculation code runs in three places: in the build (ready pages), in the tests and in the browser. That is what
guarantees that the number Google reads is the number the person sees when typing.

## Layers and direction of the dependencies

```
data/tables ───┐
               ▼
src/calc  ◄── src/ui  ◄── src/site  ◄── scripts/build.js
(math)        (browser)   (generation)   content/ comes in here
```

The arrow points to what is imported. The opposite is blocked by ESLint (`no-restricted-imports`).

- **`src/calc/`**: receives values and the year's table (`t`), returns an object with numbers. No system date, no HTML.
  Example: `termination(e, t)` builds a context and adds up earnings, deductions and FGTS in separate functions.
- **`src/ui/render/`**: turns the object of the calculation into HTML. `render.js` only gathers the files of the folder.
- **`src/ui/calculators/`**: fields, `calculate` and `render` of each calculator. The order on the site is in `ORDER`, in
  `calculators.js`.
- **`src/ui/form.js`, `privacy.js`, `app.js`**: connection with the page. `storage.js` isolates localStorage.
- **`src/ui/params.js`**: each field and option has an internal name in English (`name`, `value`) and a public one in
  Portuguese (`param`), used in the links and in the form controls. The conversion happens only here.
- **`src/ui/legacy-storage.js`**: moves what older versions stored (Portuguese keys and fields) to the current format.
- **`src/site/`**: `createSite()` returns the `site` object (configuration, addresses, frame), which every page receives.
  `pages/` has the fixed ones; `programmatic/`, the ones generated per amount.
- **`scripts/`**: everything that touches disk, network or Chrome.

## The bundler

`scripts/_bundler.js` joins the modules of `src/calc` and `src/ui` into one `app.js` with regular expressions. It is small
and has no dependency, but it has rules:

- `import { a } from '...'` and `export function|const` are the accepted forms. `export default`, `import * as x`,
  `import '...'` and aliases (`a as b`) stop the build: they would vanish from the bundle and only break in the browser.
- All the modules share one scope: **a top-level name is not repeated in the bundle**, not even between distant files.
- A new file goes into `MODULES`, after the ones it imports.

`test/bundler.test.js` checks the list against the imports and runs the joined file on a page.

## Where to put new code

| Change | Place |
| --- | --- |
| Value set by law | `data/tables/<year>.json` |
| Calculation rule | `src/calc/` |
| New calculator | calculation in `src/calc/`, screen in `src/ui/render/`, fields in `src/ui/calculators/`, slug in `ORDER`, text in `content/calculators/` |
| New fixed page | `src/site/pages/` (or just `content/pages/`, if it is text) |
| Page per amount | `src/site/programmatic/` |
| Rule about external input | `src/ui/safe.js` |

## Decisions

- **No framework and no off-the-shelf bundler**: the pages need to exist ready in HTML and the script is small. `NOTES.md` has the details.
- **Coverage with c8**: the native coverage of `node:test` is still marked as experimental in Node 22.
- **CSP through `<meta>`**: it is less than an HTTP header, but it is what GitHub Pages allows.

## References

- [Node.js 22: test runner](https://nodejs.org/docs/latest-v22.x/api/test.html)
- [ESLint: configuration files](https://eslint.org/docs/latest/use/configure/configuration-files)
- [MDN: JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [web.dev: Core Web Vitals](https://web.dev/articles/vitals)
- [web.dev: strict CSP](https://web.dev/articles/strict-csp)
- [web.dev: automated accessibility testing](https://web.dev/learn/accessibility/test-automated)
- [GitHub: secure use of Actions](https://docs.github.com/en/actions/reference/security/secure-use)
- [Husky: how to](https://typicode.github.io/husky/how-to.html)
