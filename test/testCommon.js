import {
    allGroups, argsURL, datetimeText, errorMessage, findGroup, groupStocks, inputValue, labeled, messageBox, parseArgs, percentText,
    periodText, plural, renderPage, saveFile, stockLink, stocksTable, summaryList, targetText
} from '../lib/common.js';
import {createWindow, elementsText, pageLinks, pageText, tablesText, testCreated, testCreatedText, testRun} from './helpers.js';
import {html, text} from '../lib/dom.js';
import {strict as assert} from 'node:assert';
import {main} from '../lib/app.js';
import {saveGroups} from '../lib/store.js';
import test from 'node:test';


test('parseArgs', () => {
    assert.deepEqual(parseArgs(''), {});
    assert.deepEqual(parseArgs('#'), {});
    assert.deepEqual(parseArgs('#page=group&group=S%26P+100'), {'page': 'group', 'group': 'S&P 100'});
});


test('argsURL', () => {
    assert.equal(argsURL({}), '#');
    assert.equal(argsURL({'page': 'group', 'group': 'S&P 100'}), '#page=group&group=S%26P+100');
    assert.deepEqual(parseArgs(argsURL({'page': 'stock', 'symbol': 'BRK-B'})), {'page': 'stock', 'symbol': 'BRK-B'});
});


test('renderPage', async () => {
    const window = createWindow('');
    const app = await main(window);

    // No "Back" link or message
    renderPage(app, 'A <Title>', null, null, html('p', null, text('The content.')));
    assert.equal(window.document.title, 'A <Title>');
    assert.equal(
        window.document.getElementById('app').innerHTML,
        '<h1>A &lt;Title&gt;</h1>' +
        '<nav><span><b aria-current="page">Runs</b> | <a href="#page=new">New Run</a> | <a href="#page=stocks">Stocks</a> | ' +
        '<a href="#page=groups">Groups</a> | <a href="https://github.com/craigahobbs/markowitz#readme">About</a></span>' +
        '<span class="note">Prices from 2020-01 through 2023-04 - updated 2026-10-10</span></nav>' +
        '<p>The content.</p>'
    );

    // A "Back" link and a message
    renderPage(app, 'Title', {'page': 'stocks'}, 'A <message>.', null);
    assert.equal(
        window.document.getElementById('app').innerHTML,
        '<p><a href="#page=stocks">Back</a></p>' +
        '<h1>Title</h1>' +
        '<nav><span><b aria-current="page">Runs</b> | <a href="#page=new">New Run</a> | <a href="#page=stocks">Stocks</a> | ' +
        '<a href="#page=groups">Groups</a> | <a href="https://github.com/craigahobbs/markowitz#readme">About</a></span>' +
        '<span class="note">Prices from 2020-01 through 2023-04 - updated 2026-10-10</span></nav>' +
        '<p class="message">A &lt;message&gt;.</p>'
    );
});


test('renderPage, menu', async () => {
    // A menu item's page - its menu item isn't a link
    const menus = {};
    for (const hash of ['', '#page=runs', '#page=new', '#page=stocks', '#page=groups', '#page=new&group=Test', '#page=stock&symbol=A',
        '#page=unknown']) {
        const window = createWindow(hash);
        await main(window);
        menus[hash] = [
            elementsText(window.document, 'nav [aria-current="page"]').join(),
            elementsText(window.document, 'nav a[href^="#"]').join()
        ];
        const about = window.document.querySelector('nav a:last-child');
        assert.deepEqual([about.textContent, about.getAttribute('href')], ['About', 'https://github.com/craigahobbs/markowitz#readme']);
    }
    assert.deepEqual(menus, {
        '': ['Runs', 'New Run,Stocks,Groups'],
        '#page=runs': ['Runs', 'New Run,Stocks,Groups'],
        '#page=new': ['New Run', 'Runs,Stocks,Groups'],
        '#page=stocks': ['Stocks', 'Runs,New Run,Groups'],
        '#page=groups': ['Groups', 'Runs,New Run,Stocks'],
        '#page=new&group=Test': ['', 'Runs,New Run,Stocks,Groups'],
        '#page=stock&symbol=A': ['', 'Runs,New Run,Stocks,Groups'],
        '#page=unknown': ['', 'Runs,New Run,Stocks,Groups']
    });
});


test('errorMessage', async () => {
    const window = createWindow('');
    const app = await main(window);
    renderPage(app, 'Title', null, null, errorMessage('It failed.'));
    assert.equal(window.document.querySelector('#app > p').innerHTML, '<b>Error:</b> It failed.');
});


test('messageBox', async () => {
    const window = createWindow('');
    const app = await main(window);
    assert.equal(messageBox(null), null);
    renderPage(app, 'Title', null, null, messageBox('It <failed>.'));
    assert.equal(window.document.querySelector('#app > p').outerHTML, '<p class="message">It &lt;failed&gt;.</p>');
});


test('summaryList', async () => {
    // An item's value is text or element models, and a null item is nothing
    const window = createWindow('');
    const app = await main(window);
    renderPage(app, 'Title', null, null, [
        html('p', null, labeled('Note', 'A <note>.')),
        summaryList([['Name', 'IBM'], null, ['Stock', stockLink('IBM')]])
    ]);
    assert.equal(window.document.querySelector('#app > p').innerHTML, '<b>Note:</b> A &lt;note&gt;.');
    assert.equal(
        window.document.querySelector('#app > ul').innerHTML,
        '<li><b>Name:</b> IBM</li><li><b>Stock:</b> <a href="#page=stock&amp;symbol=IBM">IBM</a></li>'
    );
});


test('inputValue', async () => {
    const window = createWindow('#page=groups');
    const app = await main(window);
    window.document.getElementById('markowitz-group-name').value = 'Tech';
    assert.equal(inputValue(app, 'markowitz-group-name'), 'Tech');
});


test('saveFile', async () => {
    const window = createWindow('');
    const app = await main(window);
    saveFile(app, 'runs.json', '{"runs": []}');
    assert.equal(window.savedFiles.length, 1);
    assert.equal(window.savedFiles[0].name, 'runs.json');
    assert.equal(window.savedFiles[0].blob.content, '{"runs": []}');
    assert.equal(window.savedFiles[0].blob.type, 'application/json');
    assert.equal(window.savedFiles[0].revoked, true);
});


test('allGroups', async () => {
    // The custom groups - a custom group with a built-in group's name is ignored
    const window = createWindow('');
    saveGroups(window, [{'name': 'Test', 'symbols': ['A']}, {'name': 'Pair', 'symbols': ['A', 'B']}]);
    const app = await main(window);
    const groups = allGroups(app);
    assert.deepEqual(groups, [
        {'name': 'Pair', 'symbols': ['A', 'B'], 'custom': true},
        {'name': 'Test', 'symbols': ['A', 'B', 'C', 'D'], 'custom': false},
        {'name': 'Wide', 'symbols': ['A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD', 'XYZ'], 'custom': false}
    ]);

    // Find a group
    assert.equal(findGroup(groups, 'Test'), groups[1]);
    assert.equal(findGroup(groups, 'Unknown'), null);

    // A group's stocks, and its stocks without prices
    const {stocks, missing} = groupStocks(app, groups[2]);
    assert.deepEqual(stocks.map((stock) => stock.symbol), ['A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD']);
    assert.deepEqual(missing, ['XYZ']);
});


test('stocksTable', async () => {
    const window = createWindow('');
    const app = await main(window);
    renderPage(app, 'Title', null, null, [stocksTable([app.data.stocks.get('GAP'), app.data.stocks.get('NEW')]), stockLink('BRK-B')]);
    assert.deepEqual(tablesText(window), [[
        ['Stock', 'Name', 'First Month', 'Last Month', 'Months'],
        ['GAP', 'Gap <Inc>', '2020-01', '2023-04', '39'],
        ['NEW', '', '2023-01', '2023-04', '4']
    ]]);
    assert.deepEqual(pageLinks(window).slice(4), [
        ['GAP', '#page=stock&symbol=GAP'],
        ['NEW', '#page=stock&symbol=NEW'],
        ['BRK-B', '#page=stock&symbol=BRK-B']
    ]);
    assert.equal(pageText(window).includes('Gap <Inc>'), true);
});


test('plural', () => {
    assert.equal(plural(0, 'stock'), '0 stocks');
    assert.equal(plural(1, 'stock'), '1 stock');
    assert.equal(plural(2, 'stock'), '2 stocks');
});


test('percentText', () => {
    assert.equal(percentText(5), '5.00%');
    assert.equal(percentText(-12.3456), '-12.35%');
});


test('targetText', () => {
    assert.equal(targetText(5), '5%');
    assert.equal(targetText(7.5), '7.5%');
    assert.equal(targetText(6.167781186), '6.17%');
    assert.equal(targetText(-0.5), '-0.5%');
});


test('periodText', () => {
    assert.equal(periodText(testRun), '36 months to 2023-01');
});


test('datetimeText', () => {
    assert.equal(datetimeText(testCreated), testCreatedText);
    assert.equal(datetimeText(new Date(2026, 0, 2, 3, 4).toISOString()), '2026-01-02 03:04');
});
