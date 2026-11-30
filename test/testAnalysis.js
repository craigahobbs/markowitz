import {analyzeStocks, annualReturn, computePortfolio, inverseDelete, invertMatrix, portfolioSystem, runAnalysis} from '../lib/analysis.js';
import {
    round, testAnalysisRelatives, testHorizonRelatives, testRunPortfolios, testRunStocks, testSymbols, testTargets
} from './helpers.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Compute a target annual return's portfolio, from the stocks' covariance and expected returns
function solvePortfolio(symbols, covariance, expected, growths, horizon, target) {
    return computePortfolio(symbols, covariance, growths, invertMatrix(portfolioSystem(covariance, expected)), horizon, target);
}


// Compute a run's stock statistics and each target return's portfolio
function analyze(symbols, relatives, horizonRelatives, horizon, targets) {
    const messages = [];
    runAnalysis({symbols, relatives, horizonRelatives, horizon, targets}, (message) => {
        messages.push(message);
    });
    return messages;
}


test('runAnalysis', () => {
    // The stocks' statistics and portfolios match the original program's
    assert.deepEqual(round(analyze(testSymbols, testAnalysisRelatives, testHorizonRelatives, 3, testTargets)), round([
        {'type': 'stocks', 'stocks': testRunStocks},
        {'type': 'portfolio', 'portfolio': testRunPortfolios[0]},
        {'type': 'portfolio', 'portfolio': testRunPortfolios[1]},
        {'type': 'portfolio', 'portfolio': testRunPortfolios[2]},
        {'type': 'done'}
    ]));
});


test('runAnalysis, constraints', () => {
    // Each solved portfolio's weights are non-negative, sum to one, and meet the target return
    const {covariance, expected, growths} = analyzeStocks(testSymbols, testAnalysisRelatives, testHorizonRelatives, 3);
    let solvedCount = 0;
    for (const target of testTargets) {
        const {solved, allocations} = solvePortfolio(testSymbols, covariance, expected, growths, 3, target);
        if (solved) {
            let weightSum = 0;
            let portfolioExpected = 0;
            for (const {symbol, weight} of allocations) {
                assert.ok(weight >= 0);
                weightSum += weight;
                portfolioExpected += weight * expected[testSymbols.indexOf(symbol)];
            }
            assert.equal(round(weightSum), 1);
            assert.equal(round(annualReturn(1 + portfolioExpected / 100, 12)), round(target));
            solvedCount += 1;
        }
    }
    assert.equal(solvedCount, 2);
});


test('runAnalysis, no horizon', () => {
    // The projection's months haven't passed for a stock - it, and its portfolio, have no realized return
    const [{stocks}, {portfolio}] = analyze(['A', 'B', 'C'], testAnalysisRelatives.slice(0, 3), [[1.1], null, [1.0]], 1, [10]);
    assert.equal('realizedReturn' in stocks[0], true);
    assert.equal('realizedReturn' in stocks[1], false);
    assert.equal(portfolio.solved, true);
    assert.equal('realizedReturn' in portfolio, false);
});


test('analyzeStocks, covariance', () => {
    // The covariance matrix is symmetric, and its diagonal is the stocks' variances
    const {stocks, covariance} = analyzeStocks(testSymbols, testAnalysisRelatives, testHorizonRelatives, 3);
    for (const [ixStock, stock] of stocks.entries()) {
        assert.equal(covariance[ixStock][ixStock], stock.variance);
        for (const ixStockOther of stocks.keys()) {
            assert.equal(covariance[ixStock][ixStockOther], covariance[ixStockOther][ixStock]);
        }
    }
});


test('computePortfolio, singular', () => {
    // Two identical stocks - the system is singular, with no stock deleted
    assert.deepEqual(
        solvePortfolio(['A', 'B'], [[4, 4], [4, 4]], [1, 1], [null, null], 3, 10),
        {'target': 10, 'solved': false, 'allocations': [], 'deleted': [], 'deletedWeights': []}
    );
});


test('computePortfolio, one stock', () => {
    // The target return is above both stocks' - deleting the negative weight leaves one stock, which is unsolved
    const {solved, allocations, deleted} = solvePortfolio(['A', 'B'], [[4, 1], [1, 9]], [1, 0.5], [null, null], 3, 40);
    assert.equal(solved, false);
    assert.deepEqual(allocations, []);
    assert.deepEqual(deleted, ['B']);
});


test('computePortfolio, singular deletion', () => {
    // The target return is below every stock's - deleting the negative weight leaves two stocks with the same expected
    // return, whose system is singular
    const {solved, allocations, deleted, deletedWeights} = solvePortfolio(
        ['A', 'B', 'C'], [[4, 0, 0], [0, 9, 0], [0, 0, 16]], [1, 1, 2], [null, null, null], 3, annualReturn(1.005, 12)
    );
    assert.equal(solved, false);
    assert.deepEqual(allocations, []);
    assert.deepEqual(deleted, ['C']);
    assert.deepEqual(round(deletedWeights), [-0.5]);
});


test('annualReturn', () => {
    assert.equal(annualReturn(1, 12), 0);
    assert.equal(round(annualReturn(1.01, 12)), 12.682503013);
    assert.equal(round(annualReturn(1.1, 4)), 46.41);
    assert.equal(annualReturn(0, 12), -100);
    assert.equal(annualReturn(-1.5, 12), -100);
});


test('invertMatrix', () => {
    // The second row pivots - [[2, 1], [1, 3]]'s inverse is [[3, -1], [-1, 2]] / 5
    assert.deepEqual(round(invertMatrix([[2, 1], [1, 3]])), [[0.6, -0.2], [-0.2, 0.4]]);

    // The first column's pivot is in the last row - a row interchange, undone as a column interchange
    assert.deepEqual(round(invertMatrix([[0, 1], [1, 0]])), [[0, 1], [1, 0]]);
    assert.deepEqual(round(invertMatrix([[0, 2, 0], [1, 0, 0], [0, 0, 4]])), [[0, 1, 0], [0.5, 0, 0], [0, 0, 0.25]]);
});


test('invertMatrix, singular', () => {
    assert.equal(invertMatrix([[1, 2], [2, 4]]), null);
});


test('inverseDelete', () => {
    // Deleting index 1 of [[4, 1, 2], [1, 3, 0], [2, 0, 5]] leaves the inverse of [[4, 2], [2, 5]] - [[5, -2], [-2, 4]] / 16
    const inverse = invertMatrix([[4, 1, 2], [1, 3, 0], [2, 0, 5]]);
    assert.equal(inverseDelete(inverse, [0, 2], 1), true);
    assert.deepEqual(round([[inverse[0][0], inverse[0][2]], [inverse[2][0], inverse[2][2]]]), [[0.3125, -0.125], [-0.125, 0.25]]);
});


test('inverseDelete, singular', () => {
    // Without index 0, [[1, 1], [1, 0]] leaves [[0]] - singular
    const inverse = invertMatrix([[1, 1], [1, 0]]);
    assert.equal(inverseDelete(inverse, [1], 0), false);
});


test('portfolioSystem', () => {
    assert.deepEqual(round(portfolioSystem([[4, 2], [2, 16]], [1, 3])), [
        [4, 2, 1, 1],
        [2, 16, 3, 1],
        [1, 3, 0, 0],
        [1, 1, 0, 0]
    ]);
});
