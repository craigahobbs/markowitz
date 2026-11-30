import {
    createRun, isRun, isValid, parseRunsFile, runEndIndex, runMinimumMonths, runSelect, runStocksMax, runsFileText
} from '../lib/runs.js';
import {createStock, monthIndex} from '../lib/stocks.js';
import {
    round, testAnalysisRelatives, testCreated, testHorizonRelatives, testRun, testStockData, testSymbols, testTargets
} from './helpers.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Create stocks, with a price for each month from their first months to their last months - S0, S1, ...
function priceStocks(firstMonths, lastMonths) {
    return new Map(firstMonths.map((firstMonth, ixStock) => {
        const symbol = `S${ixStock}`;
        const length = monthIndex(lastMonths[ixStock]) - monthIndex(firstMonth) + 1;
        return [symbol, createStock({symbol, 'name': '', 'currency': '', firstMonth, 'prices': Array.from({length}, () => 1)})];
    }));
}


// The test stock data's stocks
function testStocks() {
    return new Map(testStockData().stocks.map((stock) => [stock.symbol, createStock(stock)]));
}


test('runEndIndex', () => {
    // With fewer than ten stocks, the last month for which every stock has a price
    const lastMonths = Array.from({'length': 10}, () => '2026-09');
    lastMonths[4] = '2019-06';
    let stocks = priceStocks(Array.from({'length': 9}, () => '2000-01'), lastMonths);
    assert.equal(runEndIndex([...stocks.keys()], stocks), monthIndex('2019-06'));

    // With ten stocks, a stock's prices that end early don't end the analysis period early - two stocks' do
    stocks = priceStocks(Array.from({'length': 10}, () => '2000-01'), lastMonths);
    assert.equal(runEndIndex([...stocks.keys()], stocks), monthIndex('2026-09'));
    lastMonths[7] = '2020-01';
    stocks = priceStocks(Array.from({'length': 10}, () => '2000-01'), lastMonths);
    assert.equal(runEndIndex([...stocks.keys()], stocks), monthIndex('2020-01'));

    // Unknown stocks are ignored
    assert.equal(runEndIndex(['S0', 'XYZ'], stocks), monthIndex('2026-09'));
    assert.equal(runEndIndex(['XYZ'], stocks), null);
});


test('runStocksMax', () => {
    // A run needs two more months than stocks
    assert.equal(runStocksMax(6), 4);
    assert.equal(runStocksMax(36), 34);
});


test('runSelect', () => {
    const stocks = priceStocks(['1962-01', '1985-01', '2025-01'], ['2026-09', '2026-08', '2026-09']);

    // The end month defaults to the last month for which every stock has a price
    assert.deepEqual(runSelect(['S0', 'S1', 'S2', 'XYZ'], stocks, null, 36, []), {
        'endIndex': monthIndex('2026-08'),
        'symbols': ['S0', 'S1'],
        'excluded': [
            {'symbol': 'S2', 'reason': 'Prices start in 2025-01'},
            {'symbol': 'XYZ', 'reason': 'No prices'}
        ]
    });
    assert.deepEqual(runSelect(['S0', 'S1'], stocks, monthIndex('2026-09'), 36, []), {
        'endIndex': monthIndex('2026-09'),
        'symbols': ['S0'],
        'excluded': [{'symbol': 'S1', 'reason': 'Prices end in 2026-08'}]
    });

    // Excluded stocks - an excluded stock without prices for the analysis period is excluded for its prices, and the
    // end month is the stocks' (not excluded)
    assert.deepEqual(runSelect(['S0', 'S1', 'S2'], stocks, null, 36, ['S1', 'S2']), {
        'endIndex': monthIndex('2026-09'),
        'symbols': ['S0'],
        'excluded': [
            {'symbol': 'S1', 'reason': 'Prices end in 2026-08'},
            {'symbol': 'S2', 'reason': 'Prices start in 2025-01'}
        ]
    });
    assert.deepEqual(runSelect(['S0', 'S1'], stocks, monthIndex('2026-08'), 36, ['S1']), {
        'endIndex': monthIndex('2026-08'),
        'symbols': ['S0'],
        'excluded': [{'symbol': 'S1', 'reason': 'Excluded by the user'}]
    });

    // No stock has prices
    assert.deepEqual(runSelect(['XYZ'], stocks, null, 36, []), {
        'endIndex': null,
        'symbols': [],
        'excluded': [{'symbol': 'XYZ', 'reason': 'No prices'}]
    });
});


test('runMinimumMonths', () => {
    // Ten stocks with 24 months of prices, and four with 12 - the minimum months are more than the four's, and the
    // recommended months are twice the ten
    const firstMonths = [...Array.from({'length': 10}, () => '2024-09'), ...Array.from({'length': 4}, () => '2025-09')];
    let stocks = priceStocks(firstMonths, firstMonths.map(() => '2026-09'));
    const symbols = [...stocks.keys()];
    assert.deepEqual(runMinimumMonths(symbols, stocks, null), {'months': 13, 'count': 10, 'recommended': 20, 'recommendedCount': 10});

    // An end month - a year earlier, the ten stocks have 12 months of prices and the four stocks have none
    assert.deepEqual(
        runMinimumMonths(symbols, stocks, monthIndex('2025-09')),
        {'months': 12, 'count': 10, 'recommended': 13, 'recommendedCount': 0}
    );

    // Unknown stocks, and stocks whose prices end before the end month, are ignored
    assert.deepEqual(
        runMinimumMonths([...symbols, 'XYZ'], stocks, monthIndex('2026-10')),
        {'months': 6, 'count': 0, 'recommended': 6, 'recommendedCount': 0}
    );
    assert.deepEqual(runMinimumMonths(['XYZ'], stocks, null), {'months': 6, 'count': 0, 'recommended': 6, 'recommendedCount': 0});

    // More stocks than recommended for the most months, and more than a run can have
    stocks = priceStocks(Array.from({'length': 301}, () => '1900-01'), Array.from({'length': 301}, () => '2026-09'));
    assert.deepEqual(
        runMinimumMonths([...stocks.keys()], stocks, null),
        {'months': 303, 'count': 301, 'recommended': null, 'recommendedCount': 301}
    );
    stocks = priceStocks(Array.from({'length': 599}, () => '1900-01'), Array.from({'length': 599}, () => '2026-09'));
    assert.deepEqual(
        runMinimumMonths([...stocks.keys()], stocks, null),
        {'months': null, 'count': 599, 'recommended': null, 'recommendedCount': 599}
    );
});


test('createRun', () => {
    const stocks = testStocks();
    const request = {
        'name': 'Test Run',
        'group': {'name': 'Wide', 'symbols': ['A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD', 'XYZ']},
        'exclude': ['OLD'],
        'endIndex': monthIndex('2023-01'),
        'months': 36,
        'horizon': 3,
        'targets': testTargets
    };
    const {run, job} = createRun(request, stocks, 'r1', testCreated);
    assert.deepEqual(run, {
        'id': 'r1',
        'name': 'Test Run',
        'created': testCreated,
        'group': 'Wide',
        'symbols': testSymbols,
        'endMonth': '2023-01',
        'months': 36,
        'horizon': 3,
        'targets': testTargets,
        'stocks': [],
        'portfolios': [],
        'excluded': [
            {'symbol': 'GAP', 'reason': 'No price for 2021-06'},
            {'symbol': 'NEW', 'reason': 'Prices start in 2023-01'},
            {'symbol': 'OLD', 'reason': 'Prices end in 2020-03'},
            {'symbol': 'XYZ', 'reason': 'No prices'}
        ]
    });
    assert.deepEqual(round(job), round({
        'symbols': testSymbols,
        'relatives': testAnalysisRelatives,
        'horizonRelatives': testHorizonRelatives,
        'horizon': 3,
        'targets': testTargets
    }));

    // The default end month - the projection's months haven't passed, and GAP has a price for every month
    const {'run': defaultRun, 'job': defaultJob} = createRun({...request, 'endIndex': null, 'months': 12}, stocks, 'r2', testCreated);
    assert.equal(defaultRun.endMonth, '2023-04');
    assert.deepEqual(defaultRun.symbols, [...testSymbols, 'GAP']);
    assert.deepEqual(defaultJob.horizonRelatives, [null, null, null, null, null]);
});


test('createRun, errors', () => {
    const stocks = testStocks();
    const request = {
        'name': 'Test Run',
        'group': {'name': 'Test', 'symbols': testSymbols},
        'exclude': ['B', 'C', 'D'],
        'endIndex': null,
        'months': 36,
        'horizon': 3,
        'targets': [10]
    };
    assert.deepEqual(createRun(request, stocks, 'r1', testCreated), {
        'error': 'Fewer than two of the group\'s stocks have prices for the analysis period.'
    });
    assert.deepEqual(createRun({...request, 'exclude': [], 'months': 5}, stocks, 'r1', testCreated), {
        'error': 'There are too many of the group\'s stocks with prices for the analysis period (4) for its months (5) - a run ' +
            'needs at least 2 more months than stocks. Increase the months in the analysis period, or exclude stocks.'
    });
});


test('isValid', () => {
    // Strings, numbers, and booleans
    assert.equal(isValid('abc', 'string'), true);
    assert.equal(isValid(1, 'string'), false);
    assert.equal(isValid(1.5, 'number'), true);
    assert.equal(isValid(Infinity, 'number'), false);
    assert.equal(isValid('1', 'number'), false);
    assert.equal(isValid(false, 'boolean'), true);
    assert.equal(isValid(null, 'boolean'), false);

    // Arrays
    assert.equal(isValid([], ['number']), true);
    assert.equal(isValid([1, 2], ['number']), true);
    assert.equal(isValid([1, '2'], ['number']), false);
    assert.equal(isValid({}, ['number']), false);

    // Objects - with required and optional members
    const type = {'name': 'string', 'count?': 'number'};
    assert.equal(isValid({'name': 'abc'}, type), true);
    assert.equal(isValid({'name': 'abc', 'count': 1, 'other': null}, type), true);
    assert.equal(isValid({'name': 'abc', 'count': '1'}, type), false);
    assert.equal(isValid({'count': 1}, type), false);
    assert.equal(isValid(null, type), false);
    assert.equal(isValid('abc', type), false);
    assert.equal(isValid([], type), false);
});


test('isRun', () => {
    assert.equal(isRun(testRun), true);
    assert.equal(isRun({...testRun, 'months': '36'}), false);
    assert.equal(isRun({...testRun, 'id': ''}), false);
    assert.equal(isRun({...testRun, 'created': 'yesterday'}), false);
    assert.equal(isRun({...testRun, 'targets': [5, 10]}), false);
    assert.equal(isRun({...testRun, 'targets': [5], 'portfolios': [{...testRun.portfolios[2], 'solved': true}]}), false);
});


test('runsFileText', () => {
    const text = runsFileText([testRun]);
    assert.deepEqual(JSON.parse(text), {'markowitz': 'runs', 'runs': [testRun]});
    assert.deepEqual(parseRunsFile(text), [testRun]);
    assert.deepEqual(parseRunsFile(runsFileText([])), []);
});


test('parseRunsFile, invalid', () => {
    assert.equal(parseRunsFile('not JSON'), null);
    assert.equal(parseRunsFile('[]'), null);
    assert.equal(parseRunsFile('null'), null);
    assert.equal(parseRunsFile(JSON.stringify({'markowitz': 'runs'})), null);
    assert.equal(parseRunsFile(JSON.stringify({'markowitz': 'runs', 'runs': 'none'})), null);
    assert.equal(parseRunsFile(JSON.stringify({'markowitz': 'groups', 'runs': []})), null);
    assert.equal(parseRunsFile(JSON.stringify({'markowitz': 'runs', 'runs': [{...testRun, 'name': null}]})), null);
});
