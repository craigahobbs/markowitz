import {
    compareName, compareText, createStock, groupsURL, loadData, missingMonth, monthIndex, monthString, normalizeSymbols, parseList,
    priceRelatives, stockPrice, stocksURL
} from '../lib/stocks.js';
import {testCreated, testGroups, testStockData} from './helpers.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('normalizeSymbols', () => {
    assert.deepEqual(normalizeSymbols(['ko', 'IBM', 'KO', 'brk-b']), ['BRK-B', 'IBM', 'KO']);
});


test('parseList', () => {
    assert.deepEqual(parseList(' IBM, KO  MSFT,,\nAAPL '), ['IBM', 'KO', 'MSFT', 'AAPL']);
    assert.deepEqual(parseList(''), []);
});


test('monthIndex', () => {
    assert.equal(monthIndex('1967-09'), 1967 * 12 + 8);
    assert.equal(monthIndex('2023-12'), 2023 * 12 + 11);
    assert.equal(monthIndex('2023-00'), null);
    assert.equal(monthIndex('2023-13'), null);
    assert.equal(monthIndex('2023-1'), null);
    assert.equal(monthIndex('Sept 1967'), null);
    assert.equal(monthIndex(''), null);
});


test('monthString', () => {
    assert.equal(monthString(1967 * 12 + 8), '1967-09');
    assert.equal(monthString(2023 * 12 + 9), '2023-10');
    assert.equal(monthString(2023 * 12 + 11), '2023-12');
    assert.equal(monthString(2024 * 12), '2024-01');
});


test('createStock', () => {
    const stock = createStock({'symbol': 'IBM', 'name': 'IBM Corp', 'currency': 'USD', 'firstMonth': '2022-11', 'prices': [1, null, 3, 4]});
    assert.deepEqual(stock, {
        'symbol': 'IBM',
        'name': 'IBM Corp',
        'currency': 'USD',
        'firstMonth': '2022-11',
        'lastMonth': '2023-02',
        'monthCount': 3,
        'firstIndex': monthIndex('2022-11'),
        'lastIndex': monthIndex('2023-02'),
        'prices': [1, null, 3, 4]
    });
});


test('stockPrice', () => {
    const stock = createStock({'symbol': 'IBM', 'name': '', 'currency': '', 'firstMonth': '2022-11', 'prices': [1, null, 3, 4]});
    assert.equal(stockPrice(stock, monthIndex('2022-11')), 1);
    assert.equal(stockPrice(stock, monthIndex('2022-12')), null);
    assert.equal(stockPrice(stock, monthIndex('2023-02')), 4);
    assert.equal(stockPrice(stock, monthIndex('2022-10')), null);
    assert.equal(stockPrice(stock, monthIndex('2023-03')), null);
});


test('missingMonth', () => {
    const stock = createStock({'symbol': 'IBM', 'name': '', 'currency': '', 'firstMonth': '2022-11', 'prices': [1, null, 3, 4]});
    assert.equal(missingMonth(stock, monthIndex('2023-01'), monthIndex('2023-02')), null);
    assert.equal(missingMonth(stock, monthIndex('2022-11'), monthIndex('2023-02')), '2022-12');
    assert.equal(missingMonth(stock, monthIndex('2023-01'), monthIndex('2023-04')), '2023-03');
});


test('priceRelatives', () => {
    const stock = createStock({'symbol': 'IBM', 'name': '', 'currency': '', 'firstMonth': '2023-01', 'prices': [100, 110, 99, null, 120]});
    assert.deepEqual(priceRelatives(stock, monthIndex('2023-01'), 2), [1.1, 0.9]);
    assert.deepEqual(priceRelatives(stock, monthIndex('2023-03'), 0), []);

    // A month has no price - the month, or its prior month
    assert.equal(priceRelatives(stock, monthIndex('2023-01'), 3), null);
    assert.equal(priceRelatives(stock, monthIndex('2022-12'), 2), null);
});


test('loadData', async () => {
    const urls = [];
    const data = await loadData((url) => {
        urls.push(url);
        return Promise.resolve({'ok': true, 'json': () => Promise.resolve(url === stocksURL ? testStockData() : testGroups)});
    });
    assert.deepEqual(urls, [stocksURL, groupsURL]);
    assert.equal(data.updated, testCreated);
    assert.equal(data.firstMonth, '2020-01');
    assert.equal(data.lastMonth, '2023-04');
    assert.deepEqual([...data.stocks.keys()], ['A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD']);
    assert.deepEqual({...data.stocks.get('NEW'), 'prices': null}, {
        'symbol': 'NEW',
        'name': '',
        'currency': '',
        'firstMonth': '2023-01',
        'lastMonth': '2023-04',
        'monthCount': 4,
        'firstIndex': monthIndex('2023-01'),
        'lastIndex': monthIndex('2023-04'),
        'prices': null
    });
    assert.equal(data.stocks.get('GAP').monthCount, 39);

    // The groups are in name order, and their symbols are normalized
    assert.deepEqual(data.groups, [
        {'name': 'Test', 'symbols': ['A', 'B', 'C', 'D']},
        {'name': 'Wide', 'symbols': ['A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD', 'XYZ']}
    ]);
});


test('loadData, failure', async () => {
    // A file isn't found
    assert.equal(await loadData((url) => Promise.resolve({'ok': url === stocksURL, 'json': () => Promise.resolve(testStockData())})), null);

    // The fetch fails
    assert.equal(await loadData(() => Promise.reject(new Error('Offline'))), null);
});


test('compareText', () => {
    assert.equal(compareText('A', 'B'), -1);
    assert.equal(compareText('B', 'A'), 1);
    assert.equal(compareText('A', 'A'), 0);
    assert.deepEqual(['b', 'C', 'a', 'B'].sort(compareText), ['B', 'C', 'a', 'b']);
});


test('compareName', () => {
    assert.equal(compareName({'name': 'A'}, {'name': 'B'}), -1);
    assert.equal(compareName({'name': 'B'}, {'name': 'A'}), 1);
    assert.equal(compareName({'name': 'A'}, {'name': 'A'}), 0);
});
