// The Markowitz application - importing it has no side effects, "main(window)" starts it (as index.html does)

import {errorMessage, parseArgs, renderPage, stopWorker} from './common.js';
import {groupPage, groupsPage} from './groupsPages.js';
import {runPage, runsPage} from './runsPages.js';
import {stockPage, stocksPage} from './stocksPages.js';
import {loadData} from './stocks.js';
import {newRunPage} from './newRunPage.js';


// The pages - the "page" argument's page function ("page(app, args, message)"), and whether it needs the stock data
const pages = new Map([
    ['runs', [runsPage, false]],
    ['run', [runPage, false]],
    ['new', [newRunPage, true]],
    ['stocks', [stocksPage, true]],
    ['stock', [stockPage, true]],
    ['groups', [groupsPage, true]],
    ['group', [groupPage, true]]
]);


// Start the application - load the stock data and render the location's page, and again when the location changes.
// Returns the application object.
export async function main(window) {
    const data = await loadData((url) => window.fetch(url));
    const app = {window, data, 'hash': null, 'worker': null, 'render': null};
    app.render = (message) => {
        // A running run is stopped
        stopWorker(app);

        // Render the location's page, from its top
        app.hash = window.location.hash;
        const args = parseArgs(app.hash);
        const [page, needsData] = pages.get(args.page) ?? pages.get('runs');
        if (needsData && data === null) {
            renderPage(app, 'Markowitz', null, null, errorMessage('The stock data could not be loaded - reload the page to try again.'));
        } else {
            page(app, args, message);
        }
        window.scrollTo(0, 0);
    };

    // Render the location's page when it changes - unless it's rendered (see navigate)
    window.addEventListener('hashchange', () => {
        if (window.location.hash !== app.hash) {
            app.render(null);
        }
    });
    app.render(null);
    return app;
}
