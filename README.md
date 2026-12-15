# Markowitz

[![Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/badge.svg)](https://craigahobbs.github.io/responsible-maintenance/)

**[Open the Markowitz application](https://craigahobbs.github.io/markowitz/)**

Markowitz is a portfolio analyzer: for a group of stocks (e.g. the S&P 100), it computes the minimum-risk portfolio
for each of a set of target annual returns, the method of [Harry Markowitz](https://grokipedia.com/page/Harry_Markowitz).

Its analysis is a port of Program HOBBS, a Fortran 2.1 program written in 1967 to test the Markowitz method on a
brand-new Control Data 3300 mainframe at Oregon State University - which could handle at most 52 stocks. See
[the original program](https://github.com/craigahobbs/markowitz/tree/main/original#readme), and an email from its
author describing it.

Markowitz is a statically hosted JavaScript application - there is no server, it has no dependencies, and there is no
build: the repository is the site. The stocks' monthly prices are a static data file, downloaded from Yahoo Finance and
committed. Runs are computed in the browser and stored in its local storage, and can be saved to disk and loaded from
it.


## The analysis

A run analyzes a stock group's monthly prices over an analysis period (e.g. the 97 months ending 2026-09):

1. Each stock's monthly percent returns are fit to a trend line. A stock's projected return is the trend's return at
   the end of the projection (default, 3 months after the analysis period), and its risk is the variance of its
   monthly returns about the trend. The stocks' covariance is computed from the same residuals.
2. For each target annual return, the minimum-variance portfolio - the allocations that minimize the portfolio's
   variance, with the target return and allocations that sum to one - is the solution of a linear system, solved by
   Gauss-Jordan elimination.
3. A portfolio can't hold a negative allocation, so the stock with the most negative allocation is deleted and the
   system is solved again, until every allocation is non-negative (or there is no solution).

If the projection's months have passed, each stock's and portfolio's realized return is shown with its projection.

A run needs at least two more months in its analysis period than stocks - with fewer, the covariance matrix (of the
returns about their trends) is singular. At least twice as many months as stocks are recommended - with fewer, the
covariances are estimated from too few months, and the portfolios' risk is unreliable. Stocks without a price for
every month of the analysis period are excluded from the run, so a longer analysis period excludes more stocks with
short price histories. The new run form computes each group's minimum and recommended analysis periods, and uses the
recommended.


## The application

The application's pages - each has the menu, with an **About** link to this page:

- **Runs** - the runs, most recent first. Runs are stored in the browser - **Save All Runs** saves them to a file, and
  **Load Runs** loads runs files (a loaded run replaces the run with its ID).
- **New Run** - select a stock group, and the analysis period (the months default to the group's recommended
  months), projection months, and target returns. The excluded stocks - the group's stocks without a price for every
  month of the analysis period - are updated when the group, end month, or months change, and can be edited. A
  running run shows its progress, a portfolio at a time, and can be stopped.
- **Run** - the portfolios, the efficient frontier chart, the allocations, the stocks' statistics, and the excluded
  stocks and why they were excluded. **Save** saves the run to a file.
- **Stocks** - the stocks with prices, and each stock's monthly price chart
- **Groups** - the stock groups. The built-in groups can't be changed. Custom groups - of any of the built-in groups'
  stocks - are created, edited, and deleted here, and are stored in the browser.


## The stock data

The stock data is two static files, in `data/`:

- [data/groups.json](data/groups.json) - the built-in stock groups. Edit it to update an index's members (Yahoo
  Finance symbols, e.g. "BRK-B"), or to add a group - the stocks with prices are the built-in groups' stocks.

  | Group | Stocks |
  | --- | --: |
  | Dow 30 | 30 |
  | Magnificent 7 | 7 |
  | Nasdaq-100 | 101 |
  | S&P 100 | 101 |
  | S&P 500 | 503 |

- [data/stocks.json](data/stocks.json) - the stocks' monthly prices (month-end, adjusted for splits and dividends),
  downloaded from Yahoo Finance's chart API by `make data` - about 500 stocks in about a minute. The month of the
  latest trade is incomplete, so the prices end with the prior month.

A browser can't download prices from Yahoo Finance itself (its API doesn't allow cross-origin requests), so the prices
are updated by downloading them again, and committing and pushing the stock data. A GitHub Actions workflow,
[.github/workflows/data.yml](.github/workflows/data.yml), does that on the 5th of each month - after the new month's
first trade, so the prior month's prices are complete - and can be run from the repository's "Actions" tab. To update
them by hand:

~~~sh
make data
git commit -m 'Update the stock data' data/stocks.json
git push
~~~

Every page shows the earliest and the latest months with prices, and the date the stock data was updated.


## Hosting

The repository is the site - `index.html`, `lib/`, and `data/` are served as they are, so there is no build and no
`gh-pages` branch. [GitHub Pages](https://pages.github.com/) serves the `main` branch's root (the repository's
"Settings", "Pages", "Deploy from a branch"), and a push to `main` publishes it. The `.nojekyll` file serves the files
without processing them. A push by a workflow doesn't publish the site, so the stock data workflow requests the
publish itself.


## Development

Markowitz is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme). It needs
[Node.js](https://nodejs.org/) (22.22 or later - an up-to-date 22, 24, or 26) and `make` - and Python 3, to serve the
application locally.

| Command | Description |
| --- | --- |
| `make commit` | Run the unit tests, lint, documentation, and coverage - the gate before committing |
| `make test` | Run the unit tests (`TEST=<name>` runs one test) |
| `make lint` | Lint the application, the stock data tool, and the unit tests |
| `make cover` | Run the unit tests with coverage - it fails under 100% |
| `make run` | Serve the application at <http://localhost:8000/> |
| `make data` | Download the stock data, `data/stocks.json`, again |
| `make clean` | Remove the build directory and the downloaded javascript-build files |

The unit tests run with [jsdom](https://www.npmjs.com/package/jsdom) as the browser - no network access. The only npm
packages are javascript-build's development dependencies.

The project layout:

| Path | Description |
| --- | --- |
| `index.html` | The application's page and styles |
| `lib/app.js` | The application - `main(window)` loads the stock data and renders the location's page |
| `lib/analysis.js` | The Markowitz portfolio analysis - a port of the original program |
| `lib/worker.js` | The analysis Web Worker |
| `lib/stocks.js` | The stock symbols, months, stocks' monthly prices, and the stock data's loading |
| `lib/runs.js` | A run's stock selection, analysis period months, creation, and the runs file |
| `lib/store.js` | The browser's local storage - the runs and the custom stock groups |
| `lib/common.js` | The pages' common helpers |
| `lib/runsPages.js` | The runs and run pages |
| `lib/newRunPage.js` | The new run page, and a running run's progress |
| `lib/stocksPages.js` | The stocks and stock pages |
| `lib/groupsPages.js` | The groups and group pages |
| `lib/dom.js` | Element models - the pages' rendering |
| `lib/chart.js` | Line charts |
| `tools/data.js` | The stock data tool - the Yahoo Finance stock price download |
| `data/groups.json` | The built-in stock groups |
| `data/stocks.json` | The stock data - the stocks' monthly prices |
| `.github/workflows/data.yml` | The monthly stock data update |
| `test/` | The unit tests |
| `original/` | The 1967 Fortran program |

See [CLAUDE.md](CLAUDE.md) for more on the project's structure and conventions.


## License

[MIT](LICENSE)
