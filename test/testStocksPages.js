import {createWindow, pageLinks, pageText, tablesText, testCreatedText} from './helpers.js';
import {strict as assert} from 'node:assert';
import {main} from '../lib/app.js';
import test from 'node:test';


//
// Stocks page
//


test('stocksPage', async () => {
    const window = createWindow('#page=stocks');
    await main(window);
    assert.equal(window.document.title, 'Stocks');
    assert.equal(pageText(window).includes(
        'The monthly prices of 7 stocks - the stock groups\' stocks - from 2020-01 through 2023-04, adjusted for splits and ' +
        `dividends. They were downloaded from Yahoo Finance on ${testCreatedText}.`
    ), true);
    assert.deepEqual(tablesText(window), [[
        ['Stock', 'Name', 'First Month', 'Last Month', 'Months'],
        ['A', 'Stock A', '2020-01', '2023-04', '40'],
        ['B', 'Stock B', '2020-01', '2023-04', '40'],
        ['C', 'Stock C', '2020-01', '2023-04', '40'],
        ['D', 'Stock D', '2020-01', '2023-04', '40'],
        ['GAP', 'Gap <Inc>', '2020-01', '2023-04', '39'],
        ['NEW', '', '2023-01', '2023-04', '4'],
        ['OLD', 'Old Corp', '2020-01', '2020-03', '3']
    ]]);
    assert.deepEqual(pageLinks(window).slice(4, 6), [['A', '#page=stock&symbol=A'], ['B', '#page=stock&symbol=B']]);
});


//
// Stock page
//


test('stockPage', async () => {
    const window = createWindow('#page=stock&symbol=GAP');
    await main(window);
    assert.equal(window.document.title, 'GAP');
    assert.deepEqual(pageLinks(window)[0], ['Back', '#page=stocks']);
    assert.deepEqual([...window.document.querySelectorAll('#app > ul > li')].map((item) => item.textContent), [
        'Name: Gap <Inc>',
        'Currency: USD',
        'Months: 39, 2020-01 to 2023-04'
    ]);

    // The monthly price chart - the months with prices
    assert.equal(window.document.querySelector('h2').textContent, 'Monthly Price');
    const chart = window.document.querySelector('svg.chart');
    assert.equal(chart.querySelector('path.line').getAttribute('d').split(' L').length, 39);
    assert.equal(chart.querySelectorAll('circle.marker').length, 39);
    assert.deepEqual([...chart.querySelectorAll('text.label')].map((label) => label.textContent), ['Month', 'Price (adjusted)']);
    assert.deepEqual(
        [...chart.querySelectorAll('text.tick')].map((tick) => tick.textContent),
        ['2020-01', '2020-07', '2021-01', '2021-07', '2022-01', '2022-07', '2023-01', '50', '100', '200']
    );
});


test('stockPage, unknown stock', async () => {
    for (const hash of ['#page=stock&symbol=XYZ', '#page=stock']) {
        const window = createWindow(hash);
        await main(window);
        assert.equal(window.document.title, 'Stock');
        assert.deepEqual(pageLinks(window)[0], ['Back', '#page=stocks']);
        assert.equal(pageText(window).includes('Error: The stock has no prices.'), true);
    }
});
