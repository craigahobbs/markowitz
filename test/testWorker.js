import {round, testAnalysisRelatives, testHorizonRelatives, testRunPortfolios, testRunStocks, testSymbols, testTargets} from './helpers.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// The worker globals - self, its posted messages, and its onmessage (set by worker.js)
const posted = [];
globalThis.self = {
    'postMessage': (message) => {
        posted.push(message);
    }
};
await import('../lib/worker.js');


test('worker', () => {
    globalThis.self.onmessage({'data': {
        'symbols': testSymbols,
        'relatives': testAnalysisRelatives,
        'horizonRelatives': testHorizonRelatives,
        'horizon': 3,
        'targets': testTargets.slice(0, 2)
    }});
    assert.deepEqual(round(posted), round([
        {'type': 'stocks', 'stocks': testRunStocks},
        {'type': 'portfolio', 'portfolio': testRunPortfolios[0]},
        {'type': 'portfolio', 'portfolio': testRunPortfolios[1]},
        {'type': 'done'}
    ]));
});
