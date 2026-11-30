import {main, parseYahoo, stockDataText, timestampMonthIndex} from '../tools/data.js';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {monthIndex} from '../lib/stocks.js';
import test from 'node:test';
import {tmpdir} from 'node:os';


// A test Yahoo Finance chart API response - 2026-06 (no price) through 2026-10 (the current month)
function yahooResponse(meta) {
    return JSON.stringify({'chart': {'result': [{
        'meta': {...meta, 'gmtoffset': -14400, 'regularMarketTime': 1791576000},
        'timestamp': [1780286400, 1782878400, 1785556800, 1788235200, 1791576000],
        'indicators': {
            'quote': [{'close': [null, 9.5, 10.5, 12.5, 13.5]}],
            'adjclose': [{'adjclose': [null, 9, 10.123456789, 12, 13]}]
        }
    }]}});
}

// The download failed error
const downloadFailed = {'error': 'Download failed - is "TEST" a Yahoo Finance symbol? If so, try again later.', 'retry': true};


test('timestampMonthIndex', () => {
    assert.equal(timestampMonthIndex(0), monthIndex('1970-01'));
    assert.equal(timestampMonthIndex(-1), monthIndex('1969-12'));
    assert.equal(timestampMonthIndex(-2208988800), monthIndex('1900-01'));
    assert.equal(timestampMonthIndex(-73526400), monthIndex('1967-09'));
    assert.equal(timestampMonthIndex(951782399), monthIndex('2000-02'));
    assert.equal(timestampMonthIndex(951868799), monthIndex('2000-02'));
    assert.equal(timestampMonthIndex(951868800), monthIndex('2000-03'));
    assert.equal(timestampMonthIndex(1790827200 - 14400), monthIndex('2026-10'));
    assert.equal(timestampMonthIndex(1790827200 - 14401), monthIndex('2026-09'));
});


test('parseYahoo', () => {
    // The prices have seven significant digits
    const meta = {'longName': 'Test Corporation', 'shortName': 'Test', 'currency': 'USD'};
    assert.deepEqual(parseYahoo('TEST', yahooResponse(meta)), {'stock': {
        'symbol': 'TEST',
        'name': 'Test Corporation',
        'currency': 'USD',
        'firstMonth': '2026-07',
        'prices': [9, 10.12346, 12]
    }});

    // A short name, or no name and no currency
    assert.equal(parseYahoo('TEST', yahooResponse({'shortName': 'Test'})).stock.name, 'Test');
    assert.deepEqual(
        {...parseYahoo('TEST', yahooResponse({})).stock, 'prices': null},
        {'symbol': 'TEST', 'name': '', 'currency': '', 'firstMonth': '2026-07', 'prices': null}
    );
});


test('parseYahoo, month without a price', () => {
    const response = JSON.stringify({'chart': {'result': [{
        'meta': {'gmtoffset': -14400, 'regularMarketTime': 1791576000},
        'timestamp': [1780286400, 1782878400, 1785556800, 1788235200, 1791576000],
        'indicators': {'adjclose': [{'adjclose': [8, 9, null, 12]}]}
    }]}});
    assert.deepEqual(parseYahoo('TEST', response).stock, {
        'symbol': 'TEST',
        'name': '',
        'currency': '',
        'firstMonth': '2026-06',
        'prices': [8, 9, null, 12]
    });
});


test('parseYahoo, daylight saving', () => {
    // Downloaded out of daylight saving time (EST) - the months' prices in daylight saving time (EDT) are at 04:00 UTC,
    // 23:00 EST of the month's prior day. The latest trade is the evening of 2026-11-30.
    const response = JSON.stringify({'chart': {'result': [{
        'meta': {'gmtoffset': -18000, 'regularMarketTime': 1796090400},
        'timestamp': [1772341200, 1775016000, 1777608000, 1780286400, 1796090400],
        'indicators': {'adjclose': [{'adjclose': [3, 4, 5, 6, 7]}]}
    }]}});
    const {stock} = parseYahoo('TEST', response);
    assert.equal(stock.firstMonth, '2026-03');
    assert.deepEqual(stock.prices, [3, 4, 5, 6]);
});


test('parseYahoo, download failed', () => {
    assert.deepEqual(parseYahoo('TEST', null), downloadFailed);
    assert.deepEqual(parseYahoo('TEST', 'Too Many Requests'), downloadFailed);
    assert.deepEqual(parseYahoo('TEST', '{}'), downloadFailed);
    assert.deepEqual(parseYahoo('TEST', '{"chart": {"result": null, "error": {"code": "Not Found"}}}'), downloadFailed);
    assert.deepEqual(parseYahoo('TEST', '{"chart": {"result": []}}'), downloadFailed);
});


test('parseYahoo, no prices', () => {
    // No timestamps and no adjusted prices
    const response = JSON.stringify({'chart': {'result': [{
        'meta': {'gmtoffset': -14400, 'regularMarketTime': 1791576000},
        'indicators': {'quote': [{}], 'adjclose': [{}]}
    }]}});
    assert.deepEqual(parseYahoo('TEST', response), {'error': 'Yahoo Finance has no prices for "TEST"'});
});


test('parseYahoo, incomplete', () => {
    // First traded this month (2026-10-01) - its only prices are in the current, incomplete, month
    const response = JSON.stringify({'chart': {'result': [{
        'meta': {'gmtoffset': -14400, 'regularMarketTime': 1791835202},
        'timestamp': [1790827200, 1791835200],
        'indicators': {'adjclose': [{'adjclose': [73.15, 75.89]}]}
    }]}});
    assert.deepEqual(
        parseYahoo('TEST', response),
        {'error': 'No complete month of prices yet - its prices start in 2026-10, the current month'}
    );
});


test('stockDataText', () => {
    const stocks = [
        {'symbol': 'IBM', 'name': 'IBM', 'currency': 'USD', 'firstMonth': '2026-07', 'prices': [1, null, 3]},
        {'symbol': 'KO', 'name': 'Coca-Cola', 'currency': 'USD', 'firstMonth': '2026-08', 'prices': [2]}
    ];
    const text = stockDataText('2026-10-10T12:30:00.000Z', stocks);
    assert.equal(
        text,
        '{"updated": "2026-10-10T12:30:00.000Z", "stocks": [\n' +
        '{"symbol":"IBM","name":"IBM","currency":"USD","firstMonth":"2026-07","prices":[1,null,3]},\n' +
        '{"symbol":"KO","name":"Coca-Cola","currency":"USD","firstMonth":"2026-08","prices":[2]}\n' +
        ']}\n'
    );
    assert.deepEqual(JSON.parse(text), {'updated': '2026-10-10T12:30:00.000Z', stocks});
});


// Run the stock data tool in a temporary stock data directory, with the stock groups' symbols, the current stock data
// (null for none), and each stock's responses in order (the last repeats - null fails the fetch). Returns the exit
// status, the log, the requests, and the stock data written (null if none).
async function runMain(symbols, currentStocks, responses) {
    const dir = await mkdtemp(join(tmpdir(), 'markowitz-'));
    try {
        const groups = [{'name': 'Test', symbols}, {'name': 'Other', 'symbols': symbols.slice(0, 1)}];
        await writeFile(join(dir, 'groups.json'), JSON.stringify(groups));
        if (currentStocks !== null) {
            await writeFile(join(dir, 'stocks.json'), stockDataText('2026-09-09T12:30:00.000Z', currentStocks));
        }
        const log = [];
        const requests = [];
        const status = await main({
            dir,
            'fetch': (url, options) => {
                requests.push([url, options]);
                const symbol = decodeURIComponent(url.slice(url.lastIndexOf('/') + 1, url.indexOf('?')));
                const response = responses[symbol].length > 1 ? responses[symbol].shift() : responses[symbol][0];
                return response !== null
                    ? Promise.resolve({'text': () => Promise.resolve(response)})
                    : Promise.reject(new Error('Offline'));
            },
            'log': (message) => {
                log.push(message);
            },
            'now': new Date('2026-10-10T12:30:00.000Z'),
            'retryDelay': 1
        });
        const stockData = await readFile(join(dir, 'stocks.json'), 'utf-8').then(JSON.parse, () => null);
        return {status, log, requests, stockData};
    } finally {
        await rm(dir, {'recursive': true});
    }
}


test('main', async () => {
    // More stocks than a chunk
    const symbols = Array.from({'length': 12}, (_value, ixSymbol) => `S${String(ixSymbol).padStart(2, '0')}`);
    const responses = Object.fromEntries(symbols.map((symbol) => [symbol, [yahooResponse({'longName': `Stock ${symbol}`})]]));
    const {status, log, requests, stockData} = await runMain(['BRK-B', 's11', ...symbols.slice(0, 11)], null, {
        ...responses,
        'BRK-B': [yahooResponse({'longName': 'Berkshire', 'currency': 'USD'})]
    });
    assert.equal(status, 0);
    assert.deepEqual(log, ['Downloading 13 stocks\' prices...', 'Updated 13 of 13 stocks']);
    assert.equal(requests.length, 13);
    assert.deepEqual(requests[0], [
        'https://query1.finance.yahoo.com/v8/finance/chart/BRK-B?period1=-2208988800&period2=9999999999&interval=1mo',
        {'headers': {'User-Agent': 'Mozilla/5.0 (compatible)'}}
    ]);

    // The stock data's stocks are in symbol order
    assert.equal(stockData.updated, '2026-10-10T12:30:00.000Z');
    assert.deepEqual(stockData.stocks.map((stock) => stock.symbol), ['BRK-B', ...symbols]);
    assert.deepEqual(stockData.stocks[0], {
        'symbol': 'BRK-B',
        'name': 'Berkshire',
        'currency': 'USD',
        'firstMonth': '2026-07',
        'prices': [9, 10.12346, 12]
    });
});


test('main, failed downloads', async () => {
    // AAA's download fails, and then succeeds; BBB's and CCC's fail - BBB keeps its current prices; DDD has no prices;
    // and the current stock data's EEE is no longer a stock group's stock
    const currentStocks = ['BBB', 'DDD', 'EEE'].map(
        (symbol) => ({symbol, 'name': `Current ${symbol}`, 'currency': 'USD', 'firstMonth': '2026-07', 'prices': [1, 2]})
    );
    const noPrices = '{"chart": {"result": [{"meta": {"gmtoffset": 0, "regularMarketTime": 0}, "indicators": {"adjclose": [{}]}}]}}';
    const {status, log, requests, stockData} = await runMain(['AAA', 'BBB', 'CCC', 'DDD'], currentStocks, {
        'AAA': [null, yahooResponse({'longName': 'Stock AAA'})],
        'BBB': ['Too Many Requests'],
        'CCC': [null],
        'DDD': [noPrices]
    });
    assert.equal(status, 0);
    assert.deepEqual(log, [
        'Downloading 4 stocks\' prices...',
        'Trying 3 failed stocks again...',
        'Failed to update BBB - kept its prices: Download failed - is "BBB" a Yahoo Finance symbol? If so, try again later.',
        'Failed to download CCC: Download failed - is "CCC" a Yahoo Finance symbol? If so, try again later.',
        'Failed to update DDD - kept its prices: Yahoo Finance has no prices for "DDD"',
        'Updated 1 of 4 stocks'
    ]);
    assert.equal(requests.length, 7);
    assert.deepEqual(stockData.stocks.map((stock) => [stock.symbol, stock.name]), [
        ['AAA', 'Stock AAA'],
        ['BBB', 'Current BBB'],
        ['DDD', 'Current DDD']
    ]);
});


test('main, no downloads', async () => {
    // Every download fails - the stock data isn't written
    const {status, log, stockData} = await runMain(['AAA'], null, {'AAA': [null]});
    assert.equal(status, 1);
    assert.deepEqual(log, [
        'Downloading 1 stocks\' prices...',
        'Trying 1 failed stocks again...',
        'Failed to download the stocks\' prices - is Yahoo Finance available?'
    ]);
    assert.equal(stockData, null);
});
