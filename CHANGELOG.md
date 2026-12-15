# Changelog

## 2026-12-15

- [ff31e60](https://github.com/craigahobbs/markowitz/commit/ff31e60) - lint with simple-lint - the makefile stub no longer downloads eslint.config.js, and the eslint dev dependencies are replaced with simple-esm-lint

- [b2f4517](https://github.com/craigahobbs/markowitz/commit/b2f4517) - Update the stock data

- [8316b32](https://github.com/craigahobbs/markowitz/commit/8316b32) - Identify the original program's computer as Oregon State's Control Data 3300

- [28a9287](https://github.com/craigahobbs/markowitz/commit/28a9287) - Link the README's original program to its GitHub README

- [f79f5af](https://github.com/craigahobbs/markowitz/commit/f79f5af) - Update the stock data

- [c97f828](https://github.com/craigahobbs/markowitz/commit/c97f828) - Format target returns without trailing zeros, and wrap the runs table's targets

- [e072d18](https://github.com/craigahobbs/markowitz/commit/e072d18) - Remove the README introduction's Web Worker link

- [86d9fe7](https://github.com/craigahobbs/markowitz/commit/86d9fe7) - Invert the portfolios' system once, and simplify and consolidate

- [9f66cf1](https://github.com/craigahobbs/markowitz/commit/9f66cf1) - Don't link the menu's current page, and add the menu's "About" link

- [7e9327b](https://github.com/craigahobbs/markowitz/commit/7e9327b) - Link to the application at the top of the README

- [473b50b](https://github.com/craigahobbs/markowitz/commit/473b50b) - Report the stock data's earliest month, and style the page action links as buttons

- [3ed0dba](https://github.com/craigahobbs/markowitz/commit/3ed0dba) - Port to a statically hosted JavaScript application

- [e982e3c](https://github.com/craigahobbs/markowitz/commit/e982e3c) - Require two more months than stocks, and default to twice as many

- [70f5e8d](https://github.com/craigahobbs/markowitz/commit/70f5e8d) - Add Mac setup instructions, SETUP.md

- [8012ec4](https://github.com/craigahobbs/markowitz/commit/8012ec4) - Test the page a stock update renders when it's done

- [dc0145e](https://github.com/craigahobbs/markowitz/commit/dc0145e) - Fix documentation drift in CLAUDE.md and README.md

- [49f871e](https://github.com/craigahobbs/markowitz/commit/49f871e) - Move the month helper tests to the frontend suite

- [d388caa](https://github.com/craigahobbs/markowitz/commit/d388caa) - Reject cross-origin API requests

- [aeb79f1](https://github.com/craigahobbs/markowitz/commit/aeb79f1) - Suggest retrying a failed Yahoo Finance download

- [a8d0e29](https://github.com/craigahobbs/markowitz/commit/a8d0e29) - Download "make init"'s stocks fifty at a time

- [7cceba1](https://github.com/craigahobbs/markowitz/commit/7cceba1) - Stocks page: fetch before rendering, and count symbols after removing duplicates

- [82cdad8](https://github.com/craigahobbs/markowitz/commit/82cdad8) - Show a run's failure when it was started from the new run page

- [7af8d10](https://github.com/craigahobbs/markowitz/commit/7af8d10) - Escape the runs table's group and the stocks table's name

- [54a14f4](https://github.com/craigahobbs/markowitz/commit/54a14f4) - Fix the analysis's one-stock "solved" portfolio and negative-growth returns

- [136147c](https://github.com/craigahobbs/markowitz/commit/136147c) - Fix the misleading stock update error for a stock first traded this month

- [7f69dfd](https://github.com/craigahobbs/markowitz/commit/7f69dfd) - Simplify: share the stock query, stock link, and stock update done helpers

- [d2a4d03](https://github.com/craigahobbs/markowitz/commit/d2a4d03) - Split the frontend into page files

- [ef63ef2](https://github.com/craigahobbs/markowitz/commit/ef63ef2) - Split the backend into analysis, CouchDB, and Yahoo modules, and move the admin commands to admin/

- [631899e](https://github.com/craigahobbs/markowitz/commit/631899e) - Update the BareScript and Harry Markowitz links

- [58f3341](https://github.com/craigahobbs/markowitz/commit/58f3341) - Fix the first Stop of a stock update \(or a run\) not stopping it

- [c4dd8d3](https://github.com/craigahobbs/markowitz/commit/c4dd8d3) - Fix Stop not stopping a stock update or a run

- [33c8aa9](https://github.com/craigahobbs/markowitz/commit/33c8aa9) - Simplify: updateStocks updates the request's stock symbols

- [998caf0](https://github.com/craigahobbs/markowitz/commit/998caf0) - Simplify: share the run document, document deletion, and summary helpers

- [e3e4220](https://github.com/craigahobbs/markowitz/commit/e3e4220) - Compute each pair of stocks' covariance once

- [de285f4](https://github.com/craigahobbs/markowitz/commit/de285f4) - Compute portfolios from the system's inverse, updated for each deletion

- [3ee18ef](https://github.com/craigahobbs/markowitz/commit/3ee18ef) - Speed up the Gauss-Jordan elimination's inner loop

- [aa6c2f1](https://github.com/craigahobbs/markowitz/commit/aa6c2f1) - Raise a run's maximum analysis period to 600 months

- [5be4e67](https://github.com/craigahobbs/markowitz/commit/5be4e67) - Compute a run's portfolios a request at a time, showing the run's progress

- [d2e1e87](https://github.com/craigahobbs/markowitz/commit/d2e1e87) - Allow the WSGI application's requests ten billion statements

- [405cc30](https://github.com/craigahobbs/markowitz/commit/405cc30) - Show the new run page's messages at Start Run, and a running run's page

- [3ed5477](https://github.com/craigahobbs/markowitz/commit/3ed5477) - Update stocks a chunk at a time, showing the update's progress

- [3eeef11](https://github.com/craigahobbs/markowitz/commit/3eeef11) - Simplify stock downloads, the new run page's fetches, and the admin CLI

- [76db516](https://github.com/craigahobbs/markowitz/commit/76db516) - Exclude stale stocks instead of ending a run's analysis period early

- [f1c4a64](https://github.com/craigahobbs/markowitz/commit/f1c4a64) - Fix stock price months downloaded out of daylight saving time

- [668ee25](https://github.com/craigahobbs/markowitz/commit/668ee25) - Add the project README, and make the original email the original directory's README

- [ce81dab](https://github.com/craigahobbs/markowitz/commit/ce81dab) - Add stock groups, group runs with exclusion notes, and database setup

- [2ee4081](https://github.com/craigahobbs/markowitz/commit/2ee4081) - Port the 1967 Markowitz Fortran program to a BareScript application

- [36e6dd2](https://github.com/craigahobbs/markowitz/commit/36e6dd2) - initial commit
