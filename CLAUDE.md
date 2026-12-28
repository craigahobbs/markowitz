# CLAUDE.md

Notes for coding agents working in this repository.

## javascript-build

This is a [javascript-build](https://github.com/craigahobbs/javascript-build#readme) project. Read the javascript-build
skill before running tests, lint, or coverage, changing the Makefile, adding or upgrading a dependency, optimizing or
simplifying code, or preparing a release:
[`../javascript-build/SKILL.md`](../javascript-build/SKILL.md) if that file exists, otherwise
[https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).

Local Makefile overrides:

- `GHPAGES_SRC` - empty: `make gh-pages` does nothing (the repository is the site - see "Hosting", below)
- `USE_JSDOM` - jsdom is a development dependency (the application's tests)
- `LINT_ARGS` - also `tools/`
- `COVER_ARGS` - also `tools/` (100% coverage of the stock data tool too)

Project-specific targets:

- `make run` - serve the repository at http://localhost:8000/ (for the user, not for a coding agent - it starts a
  server that never returns)
- `make data` - download the stock data, `data/stocks.json`, again (network access - about 500 requests to Yahoo
  Finance). It rewrites a committed 1.7 MB file - run it only when asked.

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/): 100% unit
test coverage, minimal total dependencies, pedantic static analysis, and no unused code. The javascript-build skill
says how each is carried out here. After a meaningful code change, run its profile-guided optimization loop and then
its simplification loop.

## Project overview

Markowitz is a Markowitz portfolio analyzer - a statically hosted JavaScript (ES modules) application with no
dependencies: no server, no npm packages (other than javascript-build's development dependencies), and no build step.
Do not add npm dependencies.

- `index.html` - the page and its styles. It imports `lib/app.js` and calls `main(window)`.
- `lib/` - the application (browser ES modules):
  - `app.js` - `main(window)` loads the stock data and renders the location's page, and again when the location
    changes. Importing it has no side effects. The page is the location hash's `page` argument (e.g.
    `#page=stock&symbol=IBM`).
  - `analysis.js` - the Markowitz portfolio analysis (`analyzeStocks` and `computePortfolio`), a port of the original
    program, and `runAnalysis`, which runs an analysis job. It is pure computation - no DOM, storage, or stock data.
  - `worker.js` - the analysis Web Worker (a module worker): its message is an analysis job, and it posts the run's
    stocks' statistics and each portfolio as they're computed. `newRunPage.js` creates it.
  - `stocks.js` - the stock symbols, the months (a month string is "YYYY-MM", a month index is months since year
    zero), the stocks' monthly prices, and `loadData`, which fetches the stock data
  - `runs.js` - a run's stock selection (`runSelect`), its analysis period's months (`runMinimumMonths`), its creation
    (`createRun`), and the runs file (runs saved to disk) and its validation (`isRun`)
  - `store.js` - the browser's local storage: the runs (a key for each, `markowitz:run:<id>`) and the custom stock
    groups (`markowitz:groups`). Every access is guarded - storage may be unavailable or full.
  - `common.js` - the pages' common helpers (`renderPage`, `navigate`, the stock groups, tables, and formatting)
  - `runsPages.js`, `newRunPage.js`, `stocksPages.js`, and `groupsPages.js` - the pages. A page function is
    `page(app, args, message)`, and its handlers render it again with its form and a message.
  - `dom.js` - element models (`{'html': tag, 'attr', 'elem', 'on'}`, `{'svg': tag, ...}`, and `{'text': text}`) and
    their rendering. The pages build element models - text is always a text node, so user-provided text needs no
    escaping.
  - `chart.js` - line charts (SVG element models)
- `tools/data.js` - the stock data tool (Node): `main` downloads the monthly prices of the stock groups' stocks from
  Yahoo Finance's chart API and writes `data/stocks.json`. It has no command-line code - the Makefile's `data` target
  calls `main` with its options (the fetch function, the log function, the time).
- `data/groups.json` - the built-in stock groups (Yahoo Finance symbols, e.g. "BRK-B" - edit it to update an index's
  members). `data/stocks.json` - the stock data - is downloaded by `make data`, and committed.
- `.github/workflows/data.yml` - the monthly stock data update: `make data`, commit and push `data/stocks.json`, and
  request the GitHub Pages build (a workflow's push doesn't start one). It runs on the 5th - the month of a stock's
  latest trade is incomplete, so a month's prices are complete only after the next month's first trade.
- `test/` - `node --test` unit tests, a test file for each source file, and `helpers.js` (the fixtures, and
  `createWindow`, a jsdom window with a fake fetch, fake analysis workers, and captured saved files)
- `original/` - the 1967 Fortran program scans that the analysis (`lib/analysis.js`) ports

Persistence is the browser's: runs and custom stock groups are in local storage, and runs are saved to disk (a file
download) and loaded from it (a file input). The stock data is read-only static files - a browser can't download prices
from Yahoo Finance (no CORS), so the application can't add or update stocks. The stocks with prices are the built-in
groups' stocks.

## Hosting

The repository is the site: GitHub Pages serves the `main` branch's root, so `index.html`, `lib/`, and `data/` are
served as committed (`.nojekyll` - without processing), and a push to `main` publishes it. There is no build directory
and no `gh-pages` branch. Keep it that way - the page's imports and fetches are relative paths, and nothing the
application needs may be generated or gitignored.

## Conventions

- The unit tests must pass with 100% coverage - statements, branches, and functions - of `lib/`, `tools/`, and `test/`.
  `make cover` fails otherwise.
- The application's code uses its `window` argument (`app.window`), never the globals - `window.document`,
  `window.localStorage`, `window.fetch`, `window.Worker`. The tests pass a jsdom window.
- Page tests start the application with `main(window)` at a location hash and inspect the document - a render test for
  each page state, and each control's handler is tested by using the control (clicking its button, changing its
  input).
- Avoid default arguments and `??` fallbacks that a test can't reach - every branch must be covered.
- The analysis's test values (`test/helpers.js`) are from a transliteration of the original Fortran program - a change
  to `lib/analysis.js` must still match them.
