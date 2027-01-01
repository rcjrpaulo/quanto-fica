# Quanto Fica: guide for agents

Static site of Brazilian labor and finance calculators (net salary, termination, vacation, 13th salary, MEI…). The Node
build generates all the HTML; in the browser, a single `app.js` recalculates live. There is no server, database or
login. It is live at https://rcjrpaulo.github.io/quanto-fica/.

What we sell here is trust in the math. A wrong cent, a table from the wrong year or a piece of data that leaves the
device are the worst possible defects.

## What to read

| File | When to read |
| --- | --- |
| `docs/agents/architecture.md` | Before creating or moving code, or touching the bundler |
| `docs/agents/testing.md` | Before writing or changing a test |
| `docs/agents/content.md` | Before touching `content/` or `data/tables/` |
| `docs/agents/skills/*.md` | Procedures to plan, implement, review, test and simplify (`/plan`, `/implement`…) |
| `README.md` | Site configuration, publishing and the January update of the tables (in Portuguese) |
| `NOTES.md` | Official sources of each rule, decisions and what is still provisional |

## Absolute restrictions

1. **A number set by law lives only in `data/tables/<year>.json`**, with the official `source`. Never in `src/`.
2. **`src/calc/` is pure**: it does not import `node:`, `src/ui` or `src/site`, and uses no browser global (ESLint blocks it).
3. **Nothing the person types leaves the device.** No `fetch`, pixel or third-party resource with the default
   configuration. AdSense and GA4 only load with an ID configured and after consent (`src/ui/privacy.js`).
4. **External input goes through `src/ui/safe.js`** (page address and localStorage) before any use.
5. **Only `paint()`, in `src/ui/form.js`, writes HTML to the page**, and only with HTML from `src/ui/render/`. Text that
   is not ours goes through `esc()`. No `eval`, inline script or inline style: the CSP blocks them.
6. **A localStorage key starts with `qf:`** (the `github.io` origin is shared with other projects) and the stored format
   does not change without handling what is already saved (`src/ui/legacy-storage.js`).
7. **A published URL does not change.** There are more than 500 indexed pages; an address that goes away needs a
   redirect. The same goes for the link parameters (`param` in the fields, `src/ui/params.js`).
8. **No production dependency.** A new tool goes into `devDependencies`, with an exact version.

## Language

Code, comments, tests, docs and commits in English. The exception is `README.md`, in Portuguese because the project has a
Portuguese name. Everything the visitor reads is in Portuguese: texts, labels, messages, `aria-label`, titles, notes and
source names in `data/tables/`. Addresses, anchors, link parameters and the file names in `content/` (they become the
address) stay in Portuguese too. Labor terms without an English equivalent keep their name (INSS, FGTS, MEI, pró-labore).

## Stack

Node 22, ES modules, JavaScript without a framework. Tests with `node:test`, coverage with c8, screens with jsdom, end to
end with puppeteer-core and the installed Chrome. ESLint (flat config), Prettier, Husky and lint-staged.

## Structure

```
data/tables/        values set by law, one file per year
content/            texts (HTML with front matter and {{ }} expressions)
src/calc/           pure calculations
src/ui/             browser: render/ (result in HTML), calculators/ (fields), form, params, privacy, safe, storage
src/site/           generation: layout, blocks, pages/ (fixed), programmatic/ (one per amount)
scripts/            build, _bundler, check, serve, og, e2e
test/               tests, support (_dom, _site, _tables) and fixtures
```

## Commands

```bash
npm run lint          # ESLint
npm run format:check  # Prettier
npm test              # all the tests
npm run coverage      # tests with a minimum coverage of 99%
npm run build         # generates dist/ (QF_TODAY=YYYY-MM-DD fixes the date)
npm run check         # links, SEO and CSP of dist/
npm run e2e           # real Chrome; does not run in CI
```

## Lint, formatting and hooks

- Limits: 400 lines per file, 80 per function, complexity 15. Today no file in `src/` has an exception.
- Prettier does not touch `content/`, `data/`, `test/fixtures/`, Markdown or HTML (`.prettierignore`).
- `commit-msg` requires Conventional Commits; `pre-commit` fixes only the changed files; `pre-push` runs lint and coverage.

## Git and publishing

- Branch from `main` and PR; `ci.yml` checks it. A push to `main` publishes to GitHub Pages (`deploy.yml`).
- The deploy also runs every day: the content changes with the date (current table, work hours, turn of the year).
- Messages in English, explaining the why. `git config blame.ignoreRevsFile .git-blame-ignore-revs` takes the formatting
  commit out of the blame.

## Security

- The CSP comes from `src/site/security.js`, through `<meta>`, because GitHub Pages does not accept custom headers.
- `site.config.json` is validated in the build. It is public: do not keep secrets in it.
- `evaluateTemplate()` runs the expressions of `content/` with `new Function`, only in the build. Never take that to the browser.
- The deploy stops if `npm audit` finds a high severity flaw, except in the scheduled publish, where it is only a warning.
  Actions are pinned to the commit SHA.

## Definition of Done

- [ ] `npm run lint`, `format:check`, `coverage`, `build` and `check` pass
- [ ] A new or changed calculation has a test with a value **worked out by hand** and a source in `NOTES.md` or in the table
- [ ] Touched `src/ui/`, the bundler or the CSP: `npm run e2e` passes
- [ ] Refactoring: `dist/` equal to the previous one with the same `QF_TODAY`, except for the hash of `app.js` and `site.css`
- [ ] `README.md`, `NOTES.md` and `docs/agents/` are still true
