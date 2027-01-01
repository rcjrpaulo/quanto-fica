# Tests

| Level | Where | What it proves |
| --- | --- | --- |
| Calculation | `salary`, `termination`, `other-calculations`, `calculation-branches`, `util` | values worked out by hand and limits of each bracket |
| Screen as text | `screens.test.js` | the HTML of the result says the right thing |
| Page | `app.test.js`, with `_dom.js` | form, localStorage, link, consent in jsdom |
| Old data and links | `legacy-storage.test.js` | what older versions stored and the parameters of shared links still work |
| Bundle | `bundler.test.js` | the joined `app.js` is complete and runs |
| Generated site | `generation.test.js`, with `_site.js` | build and check as on the command line |
| Security | `security.test.js` | malicious input, CSP and configuration |
| End to end | `npm run e2e` | real Chrome: same number as the module, zero third-party requests, active CSP |

```bash
npm test                              # everything
node --test test/termination.test.js  # one file
npm run coverage                      # report in coverage/index.html
```

## Conventions

- Plain `test()`, without `describe`. The name states the rule and the case: "art. 484-A agreement: half of the notice, 20% penalty".
- **The expected value is worked out by hand** and the comment shows the math. Copying the output of the code makes the error official.
- Text the visitor reads is expected in Portuguese, exactly as it appears on the page.
- A rule with a limit is tested at the limit and one cent after it (`insuranceInstallment(2222.17)` and `insuranceInstallment(2222.18)`).
- 2027 calculations use `t27`, the frozen copy in `test/fixtures/`, and not `data/tables/2027.json`, which changes in January.
- Each test file runs in its own process. A test that writes to disk uses `generateSite('<name>')` and erases it with `erase()`.
- jsdom neither navigates nor copies: `_dom.js` swaps `location` and `clipboard` for stand-ins that record the calls.
- The fixtures of `legacy-storage.test.js` are literal copies of what older versions wrote. They are never "updated".

## Coverage

Minimum of 99% in lines, functions, statements and branches (`.c8rc.json`), counting files no test loads. The e2e, the
local server and the image generation are left out; the rule of the server has its own test in `server.test.js`.

Coverage shows what ran, not what was checked. When changing a rule, break it on purpose and watch a test fail.
