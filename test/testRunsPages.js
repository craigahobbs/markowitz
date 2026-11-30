import {
    clickButton, createWindow, failStorage, pageLinks, pageText, settle, tablesText, testCreated, testCreatedText, testRun
} from './helpers.js';
import {loadRuns, saveRun} from '../lib/store.js';
import {strict as assert} from 'node:assert';
import {main} from '../lib/app.js';
import {runsFileText} from '../lib/runs.js';
import test from 'node:test';


// A second test run - created later, without excluded stocks or deleted stocks, and its projection's months haven't
// passed
const testRun2 = {
    ...testRun,
    'id': 'r2',
    'name': 'Later',
    'created': new Date(Date.parse(testCreated) + 60000).toISOString(),
    'horizon': 1,
    'targets': [5],
    'stocks': testRun.stocks.map(({symbol, expectedReturn, variance}) => ({symbol, expectedReturn, variance})),
    'portfolios': [
        {'target': 5, 'solved': true, 'allocations': [{'symbol': 'A', 'weight': 1}], 'deleted': [], 'deletedWeights': [], 'variance': 4}
    ],
    'excluded': []
};


// Load files with the runs page's "Load Runs" file input - a file is [name, text] (null text fails its read)
async function loadFiles(window, files) {
    const input = window.document.getElementById('markowitz-load');
    Object.defineProperty(input, 'files', {'value': files.map(([name, fileText]) => ({
        name,
        'text': () => (fileText !== null ? Promise.resolve(fileText) : Promise.reject(new Error('Not readable')))
    }))});
    input.dispatchEvent(new window.Event('change'));
    await settle();
}


//
// Runs page
//


test('runsPage', async () => {
    const window = createWindow('');
    saveRun(window, testRun);
    saveRun(window, testRun2);
    await main(window);
    assert.equal(window.document.title, 'Markowitz');
    assert.deepEqual(tablesText(window), [[
        ['Run', 'Created', 'Stocks', 'Group', 'Analysis Period', 'Targets'],
        ['Later', '2026-10-10 12:31', '4', 'Test', '36 months to 2023-01', '5.00%'],
        ['Blue <Chips>', testCreatedText, '4', 'Test', '36 months to 2023-01', '6.17%, 19.56%, 151.82%']
    ]]);
    assert.deepEqual(pageLinks(window).slice(4), [['Later', '#page=run&id=r2'], ['Blue <Chips>', '#page=run&id=r1']]);
    assert.equal(pageText(window).includes('Runs are stored in this browser.'), true);

    // Save the runs
    clickButton(window, 'Save All Runs');
    assert.equal(window.savedFiles.length, 1);
    assert.equal(window.savedFiles[0].name, 'markowitz-runs.json');
    assert.equal(window.savedFiles[0].blob.content, runsFileText([testRun2, testRun]));
});


test('runsPage, no runs', async () => {
    const window = createWindow('');
    await main(window);
    assert.deepEqual(tablesText(window), []);
    assert.equal(pageText(window).includes('There are no runs. Start a run.'), true);
    assert.deepEqual(pageLinks(window).slice(4), [['Start a run', '#page=new']]);
    assert.deepEqual([...window.document.querySelectorAll('button')].map((button) => button.textContent), ['Load Runs']);

    // The "Load Runs" button clicks the file input
    let clicks = 0;
    const input = window.document.getElementById('markowitz-load');
    input.click = () => {
        clicks += 1;
    };
    assert.equal(input.hidden, true);
    clickButton(window, 'Load Runs');
    assert.equal(clicks, 1);
});


test('runsPage, load runs', async () => {
    const window = createWindow('#page=stocks');
    saveRun(window, {...testRun, 'name': 'Replaced'});
    await main(window);
    window.location.hash = '';
    await settle();

    // Load two files' runs - a loaded run replaces the run with its ID
    await loadFiles(window, [['one.json', runsFileText([testRun])], ['two.json', runsFileText([testRun2])]]);
    assert.equal(window.document.querySelector('.message').textContent, 'Loaded 2 runs.');
    assert.deepEqual(loadRuns(window), [testRun2, testRun]);
    assert.deepEqual(tablesText(window)[0].map(([name]) => name), ['Run', 'Later', 'Blue <Chips>']);
});


test('runsPage, load runs failures', async () => {
    const window = createWindow('');
    await main(window);

    // A file that isn't a runs file, and a file that can't be read
    await loadFiles(window, [['bad.json', '{}'], ['one.json', runsFileText([testRun])], ['unreadable.json', null]]);
    assert.equal(
        window.document.querySelector('.message').textContent,
        'Loaded 1 run. "bad.json" isn\'t a runs file. "unreadable.json" isn\'t a runs file.'
    );
    assert.deepEqual(loadRuns(window), [testRun]);

    // The storage is full
    failStorage(window);
    await loadFiles(window, [['two.json', runsFileText([testRun2])]]);
    assert.equal(
        window.document.querySelector('.message').textContent,
        'Loaded 0 runs. The runs of "two.json" could not be stored - the browser\'s storage is full or unavailable.'
    );
    assert.deepEqual(loadRuns(window), [testRun]);
});


//
// Run page
//


test('runPage', async () => {
    const window = createWindow('#page=run&id=r1');
    saveRun(window, testRun);
    await main(window);
    assert.equal(window.document.title, 'Blue <Chips>');
    assert.deepEqual([...window.document.querySelectorAll('h2')].map((heading) => heading.textContent), [
        'Portfolios', 'Efficient Frontier', 'Allocations', 'Stocks', 'Excluded Stocks'
    ]);
    assert.deepEqual([...window.document.querySelectorAll('#app > ul > li')].map((item) => item.textContent), [
        'Group: Test',
        'Stocks: A, B, C, D',
        'Analysis period: 36 months to 2023-01',
        'Projection: 3 months',
        `Created: ${testCreatedText}`
    ]);
    assert.deepEqual(pageLinks(window).slice(0, 8), [
        ['Back', '#'],
        ['Runs', '#'],
        ['New Run', '#page=new'],
        ['Stocks', '#page=stocks'],
        ['Groups', '#page=groups'],
        ['About', 'https://github.com/craigahobbs/markowitz#readme'],
        ['Test', '#page=group&group=Test'],
        ['Run Again', '#page=new&id=r1']
    ]);
    assert.deepEqual(tablesText(window), [
        // The portfolios
        [
            ['Target Return', 'Realized Return', 'Risk', 'Stocks', 'Deleted'],
            ['6.17%', '67.92%', '2.53%', '4', '0'],
            ['19.56%', '58.68%', '3.02%', '3', '1'],
            ['151.82%', '', 'No solution', '0', '3']
        ],

        // The allocations
        [
            ['Stock', '6.17%', '19.56%', '151.82%'],
            ['A', '39.59%', '55.67%', ''],
            ['B', '22.88%', '6.64%', ''],
            ['C', '26.74%', '37.69%', ''],
            ['D', '10.79%', '', '']
        ],

        // The stocks
        [
            ['Stock', 'Projected Return', 'Realized Return', 'Risk'],
            ['A', '31.24%', '35.95%', '4.81%'],
            ['B', '-19.95%', '77.97%', '5.53%'],
            ['C', '11.61%', '93.53%', '4.95%'],
            ['D', '-23.00%', '118.53%', '5.50%']
        ],

        // The excluded stocks
        [
            ['Stock', 'Excluded From', 'Reason'],
            ['B', '151.82% portfolio', 'Negative allocation (-170.72%)'],
            ['C', '151.82% portfolio', 'Negative allocation (-416.14%)'],
            ['D', '19.56% portfolio', 'Negative allocation (-5.61%)'],
            ['D', '151.82% portfolio', 'Negative allocation (-112.19%)'],
            ['NEW', 'Run', 'Prices start in 2023-01']
        ]
    ]);

    // The efficient frontier chart - the solved portfolios
    assert.equal(window.document.querySelectorAll('svg.chart').length, 1);
    assert.equal(window.document.querySelectorAll('svg.chart circle.marker').length, 2);
    assert.deepEqual(
        [...window.document.querySelectorAll('svg.chart text.label')].map((label) => label.textContent),
        ['Target Return (%)', 'Risk (%)']
    );

    // Save the run
    clickButton(window, 'Save');
    assert.equal(window.savedFiles[0].name, 'Blue_Chips_.json');
    assert.equal(window.savedFiles[0].blob.content, runsFileText([testRun]));
});


test('runPage, one portfolio', async () => {
    // A run of one portfolio, without excluded stocks or realized returns - no efficient frontier or excluded stocks
    const window = createWindow('#page=run&id=r2');
    saveRun(window, testRun2);
    await main(window);
    assert.deepEqual([...window.document.querySelectorAll('h2')].map((heading) => heading.textContent), [
        'Portfolios', 'Allocations', 'Stocks'
    ]);
    assert.equal(pageText(window).includes('Projection: 1 month'), true);
    assert.deepEqual(tablesText(window), [
        [
            ['Target Return', 'Realized Return', 'Risk', 'Stocks', 'Deleted'],
            ['5.00%', '', '2.00%', '1', '0']
        ],
        [
            ['Stock', '5.00%'],
            ['A', '100.00%'],
            ['B', ''],
            ['C', ''],
            ['D', '']
        ],
        [
            ['Stock', 'Projected Return', 'Realized Return', 'Risk'],
            ['A', '31.24%', '', '4.81%'],
            ['B', '-19.95%', '', '5.53%'],
            ['C', '11.61%', '', '4.95%'],
            ['D', '-23.00%', '', '5.50%']
        ]
    ]);
    assert.equal(window.document.querySelectorAll('svg.chart').length, 0);
});


test('runPage, unknown run', async () => {
    for (const hash of ['#page=run&id=unknown', '#page=run']) {
        const window = createWindow(hash);
        saveRun(window, testRun);
        await main(window);
        assert.equal(window.document.title, 'Run');
        assert.equal(pageText(window).includes('Error: The run doesn\'t exist in this browser.'), true);
        assert.deepEqual(pageLinks(window)[0], ['Back', '#']);
    }
});


test('runPage, delete', async () => {
    const window = createWindow('#page=run&id=r1');
    saveRun(window, testRun);
    saveRun(window, testRun2);
    await main(window);
    clickButton(window, 'Delete');
    assert.equal(window.location.hash, '');
    assert.equal(window.document.title, 'Markowitz');
    assert.equal(window.document.querySelector('.message'), null);
    assert.deepEqual(loadRuns(window), [testRun2]);
});


test('runPage, delete failure', async () => {
    const window = createWindow('#page=run&id=r1');
    saveRun(window, testRun);
    await main(window);
    failStorage(window);
    clickButton(window, 'Delete');
    assert.equal(window.location.hash, '#page=run&id=r1');
    assert.equal(window.document.title, 'Blue <Chips>');
    assert.equal(window.document.querySelector('.message').textContent, 'The run could not be deleted.');
    assert.deepEqual(loadRuns(window), [testRun]);
});
