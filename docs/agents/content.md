# Content and tables

## Tables (`data/tables/<year>.json`)

- Each section has a `source` with a name and an official `https://` address. The build refuses any other protocol.
- `provisional: true` with `provisionalNote` makes the pages show the notice. It only becomes `false` with the rule published.
- Keys are in English; notes and source names appear on the pages, so they are in Portuguese.
- The January step by step is in `README.md`. After it: `npm test && npm run build && npm run check`.

## Texts (`content/`)

- Front matter `key: value` between `---` lines; body in HTML. Fields and an example in `README.md`.
- The file name becomes the page address: do not rename or translate it.
- An example number is an expression, never typed: `{{ brl(employeeInss(5000, t).value) }}`. That way it changes with the table.
- The available functions are those of `src/calc/index.js` and `src/ui/render.js`, plus `t`, `T(year)`, `link()` and `site`.
  Renaming one of them breaks texts: search `content/` first.
- Title and description are unique on the site, and the description has up to 160 characters. `npm run check` verifies it.
- A text page with fewer than 250 words produces a warning in the build.
- The guides are signed by "Equipe Quanto Fica". Do not invent an author, a testimonial or a statistic.
