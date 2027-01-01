# Quanto Fica

[![Publish](https://github.com/rcjrpaulo/quanto-fica/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/rcjrpaulo/quanto-fica/actions/workflows/deploy.yml)

**Visit the site: [rcjrpaulo.github.io/quanto-fica](https://rcjrpaulo.github.io/quanto-fica/)** (in Portuguese)

A site of labor and finance calculators for Brazil: net salary, termination pay, vacation, 13th salary, overtime, FGTS (severance fund), unemployment insurance, INSS (social security), income tax withheld at source, CLT x PJ (formal employment x contractor), MEI (individual microentrepreneur), compound interest, loans (Price x SAC), salary raise and hourly rate. The name means "how much is left".

What makes it different: the math is shown step by step (each INSS and income tax bracket), it uses the table of the right year, cites the official source, requires no sign-up and sends nothing of what you type anywhere.

It is a 100% static site. There is no server, database or login.

## Technical highlights

- **A single calculation, in three places**: the modules in `src/calc/` generate the pages in the build, run in the tests and recalculate in the browser.
- **Rule kept apart from the legal value**: each year is a data file with the official source; the code has no number set by law.
- **More than 500 pages generated** by a Node script, without a framework, with sitemap, structured data and redirects at the turn of the year.
- **Privacy verified by a test**: the Chrome test intercepts the requests and fails if any of them leaves the site.
- **Security**: Content-Security-Policy without inline scripts, validation of everything that comes from the address and from `localStorage`, Actions pinned to the commit.
- **Tests** with values worked out by hand and a minimum coverage of 99% enforced in CI.

**Stack:** JavaScript (ES modules), Node 22, `node:test`, c8, jsdom, puppeteer-core, ESLint, Prettier, GitHub Actions and GitHub Pages.

## Examples

Click a screenshot to open the page on the site.

[![Home page](docs/screenshots/home.png)](https://rcjrpaulo.github.io/quanto-fica/)

| [Net salary, with the math](https://rcjrpaulo.github.io/quanto-fica/salario-liquido/) | [Termination pay](https://rcjrpaulo.github.io/quanto-fica/rescisao/) | [Guide: how to read the payslip](https://rcjrpaulo.github.io/quanto-fica/guias/como-ler-o-holerite/) |
| :---: | :---: | :---: |
| <a href="https://rcjrpaulo.github.io/quanto-fica/salario-liquido/"><img src="docs/screenshots/net-salary.png" alt="Net salary, with the math" height="360"></a> | <a href="https://rcjrpaulo.github.io/quanto-fica/rescisao/"><img src="docs/screenshots/termination.png" alt="Termination pay" height="360"></a> | <a href="https://rcjrpaulo.github.io/quanto-fica/guias/como-ler-o-holerite/"><img src="docs/screenshots/guide.png" alt="Guide: how to read the payslip" height="360"></a> |

## What the build generates

- 17 calculators, each on its own page, with an explanation, a worked example and frequently asked questions.
- Pages per amount: "net salary of R$ X", "13th salary for someone who earns R$ X", "vacation for someone who earns R$ X" and "termination for someone who earns R$ X with N years of service".
- 14 guides, the page with the year's tables, About, Contact, Privacy Policy and Terms of Use.
- `sitemap.xml`, `robots.txt`, `404.html`, `manifest.webmanifest`, icons, sharing image, `_headers` and (with an e-mail configured) `.well-known/security.txt`.

Today there are 538 content pages, plus the redirects of the addresses with the current year.

## How to run

It needs Node 22 or newer.

```bash
npm ci            # installs the development dependencies (tests, coverage and images)
npm test          # unit tests (math done by hand, bracket limits, security)
npm run coverage  # the same tests, measuring coverage: fails below 99%
npm run build     # generates the site in dist/
npm run check     # checks links, SEO, CSP and that nothing points to third parties
npm run serve     # opens at http://localhost:8101/quanto-fica/
npm run e2e       # tests in a real Chrome (needs Google Chrome installed)
npm run og        # regenerates the sharing image and the icons (only if the brand changes)
```

Optional variables:

| Variable | What it is for |
| --- | --- |
| `QF_TODAY=2027-01-02` | Simulates the date in the build. Useful to see the site after the turn of the year. |
| `QF_CONFIG=file.json` | Uses another configuration file (the e2e uses it to test the privacy notice). |
| `QF_DIST=dist-test` | Generates in another folder (must start with `dist`). |
| `CHROME_PATH=/path/to/chrome` | Where Chrome is, if not in the default place. |
| `PORT=8101` | Port of `npm run serve` and of the e2e. |

## Development

```bash
npm run lint          # ESLint (lint:fix fixes what it can)
npm run format        # Prettier (format:check only checks)
```

`npm ci` turns on the Husky hooks: Conventional Commits messages, lint of the changed files on commit, and lint with coverage on push. The project rules, for people and for AI agents, are in [AGENTS.md](AGENTS.md); the layers and the decisions, in [docs/agents/architecture.md](docs/agents/architecture.md).

The code, the comments and the docs are in English; everything the visitor reads, and the page addresses, are in Portuguese.

## How to publish (GitHub Pages)

1. Create the `quanto-fica` repository on GitHub and push the `main` branch.
2. In **Settings → Pages**, choose **Source: GitHub Actions**.
3. The `.github/workflows/deploy.yml` workflow runs the tests, generates the site and publishes it. It runs on every push to `main`, can be started by hand and runs every day (the current table changes with the date).

GitHub turns off scheduled workflows after 60 days without activity in the repository. If that happens, just re-enable it in the Actions tab.

## Configuration: `site.config.json`

| Field | What it is |
| --- | --- |
| `name` | Name of the site. |
| `baseUrl` | Full address of the site, without a trailing slash. Goes into the canonical, the sitemap and the sharing images. |
| `basePath` | Folder where the site lives. `/quanto-fica` on GitHub project Pages; empty (`""`) with a custom domain. |
| `contactEmail` | Contact e-mail. Appears on the Contact page, in the Privacy Policy (the controller's channel, required by the LGPD, the Brazilian data protection law) and in `security.txt`. **Fill it in before turning on ads or analytics**: the build shows a prominent warning while it is empty. |
| `adsenseClient` | Google AdSense ID (`ca-pub-…`). Empty = no ads and no reserved space. |
| `adsenseSlots` | Optional. Numbers of the ad units by position: `{ "default": "123…", "result": "…", "guide": "…", "programmatic": "…" }`. |
| `ga4Id` | Google Analytics 4 ID (`G-…`). Empty = no analytics. |
| `affiliates` | Affiliate links. Format below. Empty = none. |
| `pixKey` | Pix (instant payment) key. With it, the "Apoie o projeto" (support the project) block appears. Empty = it does not appear. |

Everything related to monetization comes turned off. The build validates this file and stops with an error if any value has a strange format.

### Ads and analytics

When `adsenseClient` or `ga4Id` is filled in:

- the privacy notice appears, with separate options (ads / analytics), nothing pre-checked and the "Recusar tudo" (refuse all) and "Aceitar tudo" (accept all) buttons with the same prominence;
- AdSense and Analytics are only loaded after consent (Google Consent Mode v2, everything denied by default);
- the "Preferências de privacidade" (privacy preferences) link in the footer lets the visitor change or revoke the choice;
- the Google domains enter the Content-Security-Policy only in this case;
- the Privacy Policy starts describing this processing automatically.

Before turning it on in production, test with the real IDs: AdSense loads scripts and frames from several domains and may need an adjustment in the CSP (`src/site/security.js`).

### Affiliate links

```json
"affiliates": {
  "digital-account": {
    "label": "Nome do parceiro",
    "url": "https://example.com/?ref=abc",
    "description": "Frase curta e verdadeira sobre a oferta.",
    "pages": ["salario-liquido", "fgts"]
  }
}
```

Without `pages`, the link appears in every calculator. Every link is identified as "link de afiliado" (affiliate link) and has `rel="sponsored nofollow noopener noreferrer"`. Only `https://` addresses are accepted.

## Custom domain

1. Configure the domain in **Settings → Pages** and create the DNS that GitHub indicates.
2. In `site.config.json`, change `baseUrl` to `https://yourdomain.com` and `basePath` to `""`.
3. Push to `main`. When publishing through GitHub Actions no `CNAME` file is needed: the domain is kept in the Pages configuration.

If one day the site moves to Cloudflare Pages or Netlify, the `dist/_headers` file already brings the security headers (CSP, HSTS, X-Frame-Options and others). GitHub Pages ignores that file.

## Maintenance: updating the tables every January

Every rule with a number set by law lives in **one file per year**: `data/tables/<year>.json`. The code has no legal values.

In January, when the INSS ordinance and the unemployment insurance table come out:

1. Open `data/tables/2027.json`.
2. Update `inss.brackets` and `inss.ceiling` (MPS/MF interministerial ordinance), `unemploymentInsurance` (Ministry of Labor), `familyAllowance` and, if they change, `irrf` and `mei`.
3. In each updated section, change `"provisional": true` to `false`, delete `provisionalNote` and adjust `source` (name and official URL). When no section is provisional, change the top-level `provisional` too.
4. Update `checkedOn`.
5. Run `npm test && npm run build && npm run check`. The 2027 calculations in the tests use a frozen copy of the provisional table (`test/fixtures/provisional-2027-table.json`), so updating `data/tables/2027.json` breaks no test; what is checked in the new table is the consistency between the brackets.

To open a new year, copy the previous year's file to `data/tables/<new year>.json`, change `year`, mark as provisional what has not come out yet and update the minimum wage. The site starts using the current year's table by itself (by the date of the build, which runs every day) and visitors can change the year in any calculator. Notes and source names in these files are shown on the pages, so they are in Portuguese.

## How the project is organized

```
data/tables/         tables by year (the only thing to update in January)
src/calc/            pure calculations, used in the build, in the tests and in the browser
src/ui/              browser: render/ (result screens), calculators/ (fields), form, privacy, validation
src/site/            generator: layout, pages/ (fixed), programmatic/ (per amount), security
src/css/             style
src/assets/          images generated by npm run og
content/             texts: calculators, guides and institutional pages
scripts/             build, bundler, check, serve, e2e, og
test/                unit tests
docs/agents/         architecture, tests and work guides
```

### Format of the content files

Each file in `content/` is HTML with a front matter:

```html
---
title: Título da aba (único no site)
h1: Título da página
description: Descrição para o Google, até 160 caracteres
summary: Frase de apresentação
related: salario-liquido, ferias
guides: como-ler-o-holerite
---
<h2>Como a conta é feita</h2>
<p>O INSS de {{ brl(5000) }} é {{ brl(employeeInss(5000, t).value) }}.</p>

<section class="faq">
<h2>Perguntas frequentes</h2>
<h3>Pergunta?</h3>
<p>Resposta.</p>
</section>
```

- `{{ expression }}` is calculated in the build with the same modules as the calculators, so the examples never get out of date. `{{! v.x = netSalary({ gross: 5000 }, t) }}` keeps a value to use later.
- The `faq` section becomes the structured data of frequently asked questions.
- Guides also use `order`, `published` and `updated` (`YYYY-MM-DD` dates).
- The file name is the page address, so it stays in Portuguese.
- A new calculator needs: the text in `content/calculators/<slug>.html`, the calculation in `src/calc/`, the screen in `src/ui/render/` and the definition of the fields in `src/ui/calculators/`, with the slug in the `ORDER` list of `src/ui/calculators.js`.

## Security and privacy (LGPD)

- Nothing the visitor types leaves the browser. The values stay in the device's `localStorage`, with the `qf:` prefix, and the privacy page has the "Apagar meus dados deste aparelho" (erase my data from this device) button.
- With the default configuration, the site makes no third-party request: no external fonts, no external scripts, no pixels. `npm run e2e` proves it by intercepting the requests.
- Restrictive Content-Security-Policy on every page (no inline scripts), built from `site.config.json`.
- Everything that comes from the page address or from `localStorage` goes through validation (`src/ui/safe.js`) before being used; there are tests with malicious input.
- No backend, no database, no login: there is no server to break into and no database to leak.

Found a security problem? Use the contact on the `/contato/` page.

## Disclaimer

The calculators are estimates for checking purposes. Collective agreements, other agreements and specific situations change the result. The site does not replace an accountant, a lawyer or the company's HR.
