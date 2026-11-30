import {
    clickButton, createWindow, failStorage, pageLinks, pageText, round, setInput, tablesText, testGroups, testRun, testRunPortfolios,
    testRunStocks, testStockData, testSymbols, testTargets
} from './helpers.js';
import {groupsURL, stocksURL} from '../lib/stocks.js';
import {loadRuns, saveGroups, saveRun} from '../lib/store.js';
import {strict as assert} from 'node:assert';
import {main} from '../lib/app.js';
import {runAnalysis} from '../lib/analysis.js';
import test from 'node:test';


// Get the new run form's values
function formValues(window) {
    return Object.fromEntries(['group', 'name', 'endMonth', 'months', 'horizon', 'targets', 'exclude'].map(
        (name) => [name, window.document.getElementById(`markowitz-${name}`).value]
    ));
}


// Set the new run form's text inputs
function setForm(window, values) {
    for (const [name, value] of Object.entries(values)) {
        setInput(window, `markowitz-${name}`, value, false);
    }
}


// Get the page's notes - the paragraphs that start with a bold label
function pageNotes(window) {
    return [...window.document.querySelectorAll('#app > p')].filter((paragraph) => paragraph.firstChild.nodeName === 'B').
        map((paragraph) => paragraph.textContent);
}


// Get the page's message - null if none
function pageMessage(window) {
    const message = window.document.querySelector('.message');
    return message !== null ? message.textContent : null;
}


// Create a test window of many stocks, each with prices for every month from 1900-01 through 2026-09, and their group
// "Big" - with the test groups
function createBigWindow(hash, stockCount) {
    const window = createWindow(hash);
    const prices = Array.from({'length': (2026 - 1900) * 12 + 9}, () => 1);
    const stocks = Array.from({'length': stockCount}, (_value, ixStock) => (
        {'symbol': `S${String(ixStock).padStart(3, '0')}`, 'name': '', 'currency': 'USD', 'firstMonth': '1900-01', prices}
    ));
    const groups = [...testGroups, {'name': 'Big', 'symbols': stocks.map((stock) => stock.symbol)}];
    window.fetch = (url) => Promise.resolve({
        'ok': true,
        'json': () => Promise.resolve({[stocksURL]: {...testStockData(), stocks}, [groupsURL]: groups}[url])
    });
    return window;
}


test('newRunPage', async () => {
    const window = createWindow('#page=new');
    await main(window);
    assert.equal(window.document.title, 'New Run');
    assert.deepEqual(pageLinks(window)[0], ['Back', '#']);

    // The default form - no stock group is selected
    assert.deepEqual(formValues(window), {
        'group': '', 'name': '', 'endMonth': '', 'months': '36', 'horizon': '3', 'targets': '5, 10, 15, 20, 25', 'exclude': ''
    });
    assert.deepEqual(
        [...window.document.querySelectorAll('option')].map((option) => [option.value, option.textContent, option.selected]),
        [['', 'Select a stock group', true], ['Test', 'Test (4 stocks)', false], ['Wide', 'Wide (8 stocks)', false]]
    );
    assert.deepEqual([...window.document.querySelectorAll('label')].map((label) => label.textContent), [
        'Stock group',
        'Name',
        'End month of the analysis period, "YYYY-MM" (blank for the latest)',
        'Months in the analysis period',
        'Months in the projection',
        'Target annual returns, in percent, separated by spaces or commas',
        'Excluded stocks, separated by spaces or commas - updated when the group, end month, or months change'
    ]);
    assert.deepEqual(pageNotes(window), []);
    assert.deepEqual(tablesText(window), []);
    assert.equal(pageText(window).includes(
        'A run needs at least 2 more months than stocks - at least 2 times as many months as stocks are recommended.'
    ), true);

    // Start the run
    clickButton(window, 'Start Run');
    assert.equal(pageMessage(window), 'Select a stock group.');
});


test('newRunPage, group', async () => {
    // The group's name, its recommended months, and its excluded stocks
    const window = createWindow('#page=new&group=Test');
    await main(window);
    assert.deepEqual(pageLinks(window)[0], ['Back', '#page=group&group=Test']);
    assert.deepEqual(formValues(window), {
        'group': 'Test', 'name': 'Test', 'endMonth': '', 'months': '8', 'horizon': '3', 'targets': '5, 10, 15, 20, 25', 'exclude': ''
    });
    assert.deepEqual(
        [...window.document.querySelectorAll('option')].map((option) => [option.value, option.selected]),
        [['Test', true], ['Wide', false]]
    );
    assert.deepEqual(pageNotes(window), [
        'Minimum analysis period: 6 months - a run needs at least 2 more months than stocks, and 4 of the group\'s 4 stocks have ' +
        'prices for 6 months. Recommended: 8 months, with 4 stocks - at least 2 times as many months as stocks, for more reliable ' +
        'risk estimates.'
    ]);
    assert.equal(window.document.querySelector('h2').textContent, 'Test Stocks');
    assert.deepEqual(tablesText(window)[0].map(([symbol]) => symbol), ['Stock', 'A', 'B', 'C', 'D']);
});


test('newRunPage, group notes', async () => {
    // A group with a stock without prices, and whose stocks' prices end in 2020-03 - none has six months of prices
    let window = createWindow('#page=new&group=Wide');
    await main(window);
    assert.deepEqual(formValues(window), {
        'group': 'Wide', 'name': 'Wide', 'endMonth': '', 'months': '6', 'horizon': '3', 'targets': '5, 10, 15, 20, 25',
        'exclude': 'A B C D GAP NEW OLD XYZ'
    });
    assert.deepEqual(pageNotes(window), [
        'Warning: 1 of the group\'s 8 stocks have no prices, and are excluded from its runs.',
        'Note: Fewer than two of the group\'s stocks have prices.'
    ]);
    assert.deepEqual(tablesText(window)[0].map(([symbol]) => symbol), ['Stock', 'A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD']);

    // The end month changes - the group's minimum analysis period, and its excluded stocks, are the end month's
    setForm(window, {'months': '12'});
    setInput(window, 'markowitz-endMonth', ' 2023-04 ', true);
    assert.deepEqual(formValues(window), {
        'group': 'Wide', 'name': 'Wide', 'endMonth': ' 2023-04 ', 'months': '12', 'horizon': '3', 'targets': '5, 10, 15, 20, 25',
        'exclude': 'NEW OLD XYZ'
    });
    assert.deepEqual(pageNotes(window), [
        'Warning: 1 of the group\'s 8 stocks have no prices, and are excluded from its runs.',
        'Minimum analysis period: 7 months - a run needs at least 2 more months than stocks, and 5 of the group\'s 8 stocks have ' +
        'prices for 7 months. Recommended: 10 months, with 5 stocks - at least 2 times as many months as stocks, for more ' +
        'reliable risk estimates.'
    ]);

    // A group whose minimum analysis period is recommended
    window = createWindow('#page=new&group=Pair');
    saveGroups(window, [{'name': 'Pair', 'symbols': ['A', 'B']}]);
    await main(window);
    assert.equal(formValues(window).months, '6');
    assert.deepEqual(pageNotes(window), [
        'Minimum analysis period: 6 months - a run needs at least 2 more months than stocks, and 2 of the group\'s 2 stocks have ' +
        'prices for 6 months.'
    ]);
});


test('newRunPage, group notes of many stocks', async () => {
    // More stocks than recommended for the most months - the months are the most
    let window = createBigWindow('#page=new&group=Big', 301);
    await main(window);
    assert.equal(formValues(window).months, '600');
    assert.equal(formValues(window).exclude, '');
    assert.deepEqual(pageNotes(window), [
        'Minimum analysis period: 303 months - a run needs at least 2 more months than stocks, and 301 of the group\'s 301 stocks ' +
        'have prices for 303 months. Recommended: exclude stocks - at least 2 times as many months as stocks, for more reliable ' +
        'risk estimates, and 301 stocks have prices for 600 months (the most a run can have).'
    ]);

    // More stocks than a run can have
    window = createBigWindow('#page=new&group=Big', 599);
    await main(window);
    assert.equal(formValues(window).months, '600');
    assert.deepEqual(pageNotes(window), [
        'Note: This group can\'t be run - 599 of its 599 stocks have prices for 600 months (the most a run can have), and a run ' +
        'needs at least 2 more months than stocks. Exclude at least 1 more stocks to run it.'
    ]);
});


test('newRunPage, run again', async () => {
    // A prior run's form
    const window = createWindow('#page=new&id=r1');
    saveRun(window, testRun);
    await main(window);
    assert.deepEqual(pageLinks(window)[0], ['Back', '#page=run&id=r1']);
    assert.deepEqual(formValues(window), {
        'group': 'Test',
        'name': 'Blue <Chips>',
        'endMonth': '2023-01',
        'months': '36',
        'horizon': '3',
        'targets': testTargets.join(', '),
        'exclude': 'NEW'
    });
});


test('newRunPage, unknown run and group', async () => {
    // The default form
    const window = createWindow('#page=new&id=unknown&group=Unknown');
    await main(window);
    assert.deepEqual(pageLinks(window)[0], ['Back', '#page=run&id=unknown']);
    assert.deepEqual(formValues(window), {
        'group': '', 'name': '', 'endMonth': '', 'months': '36', 'horizon': '3', 'targets': '5, 10, 15, 20, 25', 'exclude': ''
    });
});


test('newRunPage, select group', async () => {
    const window = createWindow('#page=new');
    await main(window);

    // Select a group - the name and the months are the group's, and the other inputs are kept
    setForm(window, {'horizon': '6', 'targets': '8'});
    setInput(window, 'markowitz-group', 'Test', true);
    assert.deepEqual(formValues(window), {
        'group': 'Test', 'name': 'Test', 'endMonth': '', 'months': '8', 'horizon': '6', 'targets': '8', 'exclude': ''
    });
    assert.equal(pageMessage(window), null);

    // Select another group - a group's name is the other group's
    setInput(window, 'markowitz-group', 'Wide', true);
    assert.equal(formValues(window).group, 'Wide');
    assert.equal(formValues(window).name, 'Wide');

    // The run's name is kept
    setForm(window, {'name': ' My Run '});
    setInput(window, 'markowitz-group', 'Test', true);
    assert.equal(formValues(window).group, 'Test');
    assert.equal(formValues(window).name, ' My Run ');
});


test('newRunPage, period change', async () => {
    const window = createWindow('#page=new&group=Wide');
    await main(window);

    // The months change - the excluded stocks are updated, and the name and the other inputs are kept
    setForm(window, {'name': 'My Run', 'endMonth': '2023-04', 'exclude': 'A'});
    setInput(window, 'markowitz-months', '36', true);
    assert.deepEqual(formValues(window), {
        'group': 'Wide', 'name': 'My Run', 'endMonth': '2023-04', 'months': '36', 'horizon': '3', 'targets': '5, 10, 15, 20, 25',
        'exclude': 'NEW OLD XYZ'
    });

    // Months that aren't a number - the excluded stocks are kept
    setForm(window, {'exclude': 'A'});
    setInput(window, 'markowitz-months', 'many', true);
    assert.equal(formValues(window).months, 'many');
    assert.equal(formValues(window).exclude, 'A');

    // The other inputs don't update the excluded stocks
    setInput(window, 'markowitz-months', '36', false);
    setInput(window, 'markowitz-horizon', '6', true);
    assert.equal(formValues(window).exclude, 'A');
});


test('newRunPage, start run', async () => {
    const window = createWindow('#page=new&group=Test');
    const app = await main(window);
    setForm(window, {'name': ' Test Run ', 'endMonth': '2023-01', 'months': '36', 'targets': testTargets.join(' ')});
    clickButton(window, 'Start Run');

    // The running run's progress, and its analysis worker
    assert.equal(window.document.title, 'New Run');
    assert.equal(pageText(window).includes('Running "Test Run"... Computed 0 of 3 portfolios.'), true);
    assert.deepEqual(pageLinks(window).map(([label]) => label), ['Runs', 'New Run', 'Stocks', 'Groups', 'About']);
    const progress = window.document.querySelector('progress');
    assert.deepEqual([progress.getAttribute('max'), progress.getAttribute('value')], ['3', '0']);
    assert.equal(window.workers.length, 1);
    const [worker] = window.workers;
    assert.equal(app.worker, worker);
    assert.equal(new URL(worker.url).pathname.endsWith('/lib/worker.js'), true);
    assert.deepEqual(worker.options, {'type': 'module'});
    assert.deepEqual(worker.job.symbols, testSymbols);
    assert.equal(worker.job.horizon, 3);
    assert.deepEqual(worker.job.targets, testTargets);

    // The worker posts the stocks' statistics, and the first portfolio
    const messages = [];
    runAnalysis(worker.job, (message) => {
        messages.push(message);
    });
    worker.deliver(messages[0]);
    assert.equal(pageText(window).includes('Computed 0 of 3 portfolios.'), true);
    worker.deliver(messages[1]);
    assert.equal(pageText(window).includes('Running "Test Run"... Computed 1 of 3 portfolios.'), true);
    assert.equal(window.document.querySelector('progress').getAttribute('value'), '1');
    assert.deepEqual(loadRuns(window), []);

    // The worker is done - the run is stored, and its page is rendered
    worker.deliver(messages[2]);
    worker.deliver(messages[3]);
    worker.deliver(messages[4]);
    assert.equal(worker.terminated, true);
    assert.equal(app.worker, null);
    const [run] = loadRuns(window);
    assert.deepEqual(round(run), round({
        ...testRun,
        'id': run.id,
        'name': 'Test Run',
        'created': run.created,
        'stocks': testRunStocks,
        'portfolios': testRunPortfolios,
        'excluded': []
    }));
    assert.equal(Math.abs(Date.now() - Date.parse(run.created)) < 60000, true);
    assert.equal(window.location.hash, `#page=run&id=${run.id}`);
    assert.equal(window.document.title, 'Test Run');
    assert.equal(tablesText(window)[0][1][2], '2.53%');
});


test('newRunPage, start run with excluded stocks', async () => {
    const window = createWindow('#page=new&group=Wide');
    await main(window);

    // Stocks not excluded don't have prices for the analysis period - they're added to the excluded stocks
    setForm(window, {'endMonth': '2023-01', 'months': '36', 'targets': '10', 'exclude': 'd xyz'});
    clickButton(window, 'Start Run');
    assert.equal(
        pageMessage(window),
        'Updated the excluded stocks - 2 of the group\'s stocks don\'t have prices for the analysis period. Click "Start Run" ' +
        'again to start the run.'
    );
    assert.equal(formValues(window).exclude, 'D NEW OLD XYZ');
    assert.equal(window.workers.length, 0);

    // Start the run - a stock without a price for a month of the analysis period is excluded
    clickButton(window, 'Start Run');
    const [worker] = window.workers;
    assert.deepEqual(worker.job.symbols, ['A', 'B', 'C']);
    runAnalysis(worker.job, (message) => {
        worker.deliver(message);
    });
    const [run] = loadRuns(window);
    assert.deepEqual(run.symbols, ['A', 'B', 'C']);
    assert.deepEqual(run.excluded, [
        {'symbol': 'D', 'reason': 'Excluded by the user'},
        {'symbol': 'GAP', 'reason': 'No price for 2021-06'},
        {'symbol': 'NEW', 'reason': 'Prices start in 2023-01'},
        {'symbol': 'OLD', 'reason': 'Prices end in 2020-03'},
        {'symbol': 'XYZ', 'reason': 'No prices'}
    ]);
    assert.equal(window.document.title, 'Wide');
});


test('newRunPage, start run errors', async () => {
    const window = createWindow('#page=new&group=Test');
    await main(window);
    const form = {'name': 'Test Run', 'endMonth': '', 'months': '36', 'horizon': '3', 'targets': '5, 10', 'exclude': ''};
    const errors = {};
    for (const [name, value] of [
        ['name', ' '], ['name', 'x'.repeat(101)], ['months', '5'], ['months', '601'], ['months', '36.5'], ['months', 'many'],
        ['horizon', '0'], ['horizon', '13'], ['horizon', '1.5'], ['targets', ''], ['targets', '5, high'], ['targets', '-100'],
        ['targets', '1001'], ['targets', Array.from({'length': 31}, () => '5').join(' ')], ['endMonth', '2023-13'], ['exclude', 'B C D'],
        ['months', '4']
    ]) {
        setForm(window, {...form, [name]: value});
        clickButton(window, 'Start Run');
        errors[`${name}=${value.slice(0, 10)}`] = pageMessage(window);
        assert.equal(formValues(window)[name], value);
    }
    assert.deepEqual(errors, {
        'name= ': 'Invalid "Name" value.',
        'name=xxxxxxxxxx': 'Invalid "Name" value.',
        'months=5': 'Invalid "Months in the analysis period" value.',
        'months=601': 'Invalid "Months in the analysis period" value.',
        'months=36.5': 'Invalid "Months in the analysis period" value.',
        'months=many': 'Invalid "Months in the analysis period" value.',
        'horizon=0': 'Invalid "Months in the projection" value.',
        'horizon=13': 'Invalid "Months in the projection" value.',
        'horizon=1.5': 'Invalid "Months in the projection" value.',
        'targets=': 'Invalid "Target annual returns, in percent, separated by spaces or commas" value.',
        'targets=5, high': 'Invalid "Target annual returns, in percent, separated by spaces or commas" value.',
        'targets=-100': 'Invalid "Target annual returns, in percent, separated by spaces or commas" value.',
        'targets=1001': 'Invalid "Target annual returns, in percent, separated by spaces or commas" value.',
        'targets=5 5 5 5 5 ': 'Invalid "Target annual returns, in percent, separated by spaces or commas" value.',
        'endMonth=2023-13': 'Invalid end month "2023-13" - use "YYYY-MM".',
        'exclude=B C D': 'Fewer than two of the group\'s stocks have prices for the analysis period.',
        'months=4': 'Invalid "Months in the analysis period" value.'
    });
    assert.equal(window.workers.length, 0);

    // Too many stocks for the months
    setForm(window, {...form, 'months': '6', 'exclude': ''});
    setInput(window, 'markowitz-group', 'Wide', true);
    setForm(window, {'name': 'Wide Run', 'endMonth': '2023-04', 'months': '6', 'exclude': 'NEW OLD XYZ'});
    clickButton(window, 'Start Run');
    assert.equal(
        pageMessage(window),
        'There are too many of the group\'s stocks with prices for the analysis period (5) for its months (6) - a run needs at ' +
        'least 2 more months than stocks. Increase the months in the analysis period, or exclude stocks.'
    );
    assert.equal(window.workers.length, 0);
});


test('newRunPage, stop run', async () => {
    const window = createWindow('#page=new&group=Test');
    const app = await main(window);
    setForm(window, {'name': 'Test Run', 'targets': '8 9'});
    clickButton(window, 'Start Run');
    const [worker] = window.workers;
    assert.equal(worker.terminated, false);

    // Stop the run - the form is the run's
    clickButton(window, 'Stop');
    assert.equal(worker.terminated, true);
    assert.equal(app.worker, null);
    assert.equal(pageMessage(window), 'Stopped the run.');
    assert.deepEqual(formValues(window), {
        'group': 'Test', 'name': 'Test Run', 'endMonth': '', 'months': '8', 'horizon': '3', 'targets': '8 9', 'exclude': ''
    });
    assert.deepEqual(loadRuns(window), []);
});


test('newRunPage, run failures', async () => {
    const window = createWindow('#page=new&group=Test');
    const app = await main(window);

    // The worker fails
    clickButton(window, 'Start Run');
    window.workers[0].onerror();
    assert.equal(window.workers[0].terminated, true);
    assert.equal(app.worker, null);
    assert.equal(pageMessage(window), 'The run failed.');
    assert.equal(formValues(window).name, 'Test');

    // The run can't be stored
    failStorage(window);
    clickButton(window, 'Start Run');
    const [, worker] = window.workers;
    runAnalysis(worker.job, (message) => {
        worker.deliver(message);
    });
    assert.equal(worker.terminated, true);
    assert.equal(
        pageMessage(window),
        'The run could not be stored - the browser\'s storage is full or unavailable. Save runs to disk and delete them to make room.'
    );
    assert.equal(window.location.hash, '#page=new&group=Test');
    assert.deepEqual(loadRuns(window), []);
});
