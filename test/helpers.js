// The unit tests' helpers and fixtures

import {groupsURL, stocksURL} from '../lib/stocks.js';
import {JSDOM} from 'jsdom';
import {annualReturn} from '../lib/analysis.js';
import {readFileSync} from 'node:fs';
import {setImmediate} from 'node:timers';


// The page
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');


// Round a value's numbers, recursively, for comparison
export function round(value) {
    if (typeof value === 'number') {
        return Math.round(value * 1e9) / 1e9;
    } else if (Array.isArray(value) || ArrayBuffer.isView(value)) {
        return Array.from(value, round);
    } else if (value !== null && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, round(item)]));
    }
    return value;
}


// Wait for the pending promises and tasks (e.g. a location change's event)
export async function settle() {
    for (let ix = 0; ix < 5; ix++) {
        await new Promise((resolve) => {
            setImmediate(resolve);
        });
    }
}


//
// The analysis fixtures
//


// The test stocks' monthly price relatives, 2020-02 through 2023-04 - four decimal places, as on the original program's
// input cards
export const testSymbols = ['A', 'B', 'C', 'D'];
const testRelatives = [
    [
        1.0456, 1.0558, 0.8784, 1.0058, 1.0436, 0.9283, 0.9976, 0.9836, 1.0556, 0.9823, 0.9901, 0.9986, 0.9762,
        1.0999, 1.025, 1.0249, 0.9888, 1.0512, 0.9525, 1.0132, 1.0112, 1.0127, 0.9835, 1.0432, 0.9478, 0.9945,
        0.9984, 0.9573, 0.9561, 1.0579, 1.0713, 0.9692, 1.0516, 1.017, 1.1354, 0.9809, 0.9996, 1.043, 1.0357
    ],
    [
        1.0108, 1.1376, 1.0721, 1.0528, 0.995, 1.1197, 1.0286, 0.9314, 0.9356, 0.9788, 1.1042, 1.035, 0.9397,
        0.9724, 0.9419, 0.8898, 1.0403, 1.0514, 1.04, 0.9706, 1.0519, 1.0206, 0.9933, 0.9634, 1.0379, 0.9607,
        1.0581, 0.9875, 0.9436, 0.9623, 1.0085, 1.1016, 1.0036, 0.9994, 0.9921, 0.9508, 1.0592, 1.0297, 1.059
    ],
    [
        0.9849, 1.021, 1.0671, 0.9223, 1.0046, 1.0392, 1.0064, 1.0892, 1.0258, 1.0905, 1.0285, 0.9985, 0.9831,
        0.9374, 0.9571, 0.9599, 1.0033, 1.0366, 1.0372, 0.9934, 1.0872, 0.9638, 0.9658, 1.0468, 1.0015, 1.0452,
        1.017, 0.9914, 1.0459, 1.1395, 0.9688, 1.0623, 0.9539, 0.9584, 1.0586, 0.935, 0.9993, 1.0544, 1.1194
    ],
    [
        1.0042, 0.9729, 1.0274, 0.9373, 1.0679, 1.012, 1.0242, 1.0365, 1.0316, 1.0315, 0.9913, 1.0632, 1.072,
        1.1133, 0.9225, 1.1005, 0.941, 1.0694, 0.9025, 0.9095, 1.0291, 1.0448, 1.0252, 1.0592, 0.9909, 0.9331,
        1.0083, 0.9971, 1.0204, 1.0273, 0.9802, 1.061, 0.9711, 0.8642, 0.9851, 0.9575, 1.077, 1.029, 1.0971
    ]
];

// The test stocks' analysis period (2020-02 through 2023-01) and projection (2023-02 through 2023-04) price relatives
export const testAnalysisRelatives = testRelatives.map((relatives) => relatives.slice(0, 36));
export const testHorizonRelatives = testRelatives.map((relatives) => relatives.slice(36));

// The test target annual returns - the original program's monthly price relative targets, annualized
export const testTargets = [annualReturn(1.005, 12), annualReturn(1.015, 12), annualReturn(1.08, 12)];

// The test run's stock statistics and portfolios, as computed by a transliteration of the original Fortran program
export const testRunStocks = [
    {'symbol': 'A', 'expectedReturn': 31.237914567341374, 'variance': 23.176636108251117, 'realizedReturn': 35.949660852698194},
    {'symbol': 'B', 'expectedReturn': -19.950708023795393, 'variance': 30.600710345583668, 'realizedReturn': 77.96663127832548},
    {'symbol': 'C', 'expectedReturn': 11.60763751884646, 'variance': 24.541968416154234, 'realizedReturn': 93.52913207469793},
    {'symbol': 'D', 'expectedReturn': -23.004686657953144, 'variance': 30.26582797964631, 'realizedReturn': 118.52904733713197}
];
export const testRunPortfolios = [
    {
        'target': testTargets[0],
        'solved': true,
        'allocations': [
            {'symbol': 'A', 'weight': 0.39587544733271784},
            {'symbol': 'B', 'weight': 0.22878186905668152},
            {'symbol': 'C', 'weight': 0.2674295111830437},
            {'symbol': 'D', 'weight': 0.1079131724275569}
        ],
        'deleted': [],
        'deletedWeights': [],
        'variance': 6.38191498843673,
        'realizedReturn': 67.91586178632521
    },
    {
        'target': testTargets[1],
        'solved': true,
        'allocations': [
            {'symbol': 'A', 'weight': 0.5567053089869428},
            {'symbol': 'B', 'weight': 0.06641041655307287},
            {'symbol': 'C', 'weight': 0.3768842744599843}
        ],
        'deleted': ['D'],
        'deletedWeights': [-0.05606348427851773],
        'variance': 9.109149470933982,
        'realizedReturn': 58.68235370379473
    },
    {
        'target': testTargets[2],
        'solved': false,
        'allocations': [],
        'deleted': ['D', 'B', 'C'],
        'deletedWeights': [-1.121911752868005, -1.7071558357812422, -4.161419031709107]
    }
];


//
// The application fixtures
//


// A local time, and its display text
export const testCreated = new Date(2026, 9, 10, 12, 30).toISOString();
export const testCreatedText = '2026-10-10 12:30';

// The test stock groups (data/groups.json)
export const testGroups = [
    {'name': 'Wide', 'symbols': ['A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD', 'XYZ']},
    {'name': 'Test', 'symbols': ['d', 'c', 'B', 'A']}
];

// The test run - the test stocks' run
export const testRun = {
    'id': 'r1',
    'name': 'Blue <Chips>',
    'created': testCreated,
    'group': 'Test',
    'symbols': testSymbols,
    'endMonth': '2023-01',
    'months': 36,
    'horizon': 3,
    'targets': testTargets,
    'stocks': testRunStocks,
    'portfolios': testRunPortfolios,
    'excluded': [{'symbol': 'NEW', 'reason': 'Prices start in 2023-01'}]
};


// The test stock data (data/stocks.json) - the test stocks (A, B, C, and D) have prices from 2020-01 through 2023-04,
// GAP has no price for 2021-06, NEW's prices start in 2023-01, and OLD's prices end in 2020-03
export function testStockData() {
    const stocks = testSymbols.map((symbol, ixSymbol) => {
        const prices = [100];
        for (const relative of testRelatives[ixSymbol]) {
            prices.push(prices[prices.length - 1] * relative);
        }
        return {symbol, 'name': `Stock ${symbol}`, 'currency': 'USD', 'firstMonth': '2020-01', prices};
    });
    return {
        'updated': testCreated,
        'stocks': [
            ...stocks,
            {
                ...stocks[0],
                'symbol': 'GAP',
                'name': 'Gap <Inc>',
                'prices': stocks[0].prices.map((price, ixPrice) => (ixPrice === 17 ? null : price))
            },
            {'symbol': 'NEW', 'name': '', 'currency': '', 'firstMonth': '2023-01', 'prices': [10, 11, 12, 13]},
            {'symbol': 'OLD', 'name': 'Old Corp', 'currency': 'USD', 'firstMonth': '2020-01', 'prices': [5, 6, 7]}
        ]
    };
}


// Create a test window, at the location hash - its page is the application's, its fetch function returns the test
// stock data and the test stock groups, its workers are fake analysis workers (the array "workers"), and its saved
// files are the array "savedFiles" ({"name", "blob"})
export function createWindow(hash) {
    const {window} = new JSDOM(indexHtml, {'url': `https://example.com/markowitz/${hash}`});
    window.scrollTo = () => null;
    window.fetch = (url) => Promise.resolve({
        'ok': true,
        'json': () => Promise.resolve({[stocksURL]: testStockData(), [groupsURL]: testGroups}[url])
    });

    // A fake analysis worker - "deliver(message)" posts a message from the worker
    window.workers = [];
    window.Worker = class {
        constructor(url, options) {
            this.url = url;
            this.options = options;
            this.job = null;
            this.terminated = false;
            window.workers.push(this);
        }

        postMessage(job) {
            this.job = job;
        }

        terminate() {
            this.terminated = true;
        }

        deliver(message) {
            this.onmessage({'data': message});
        }
    };

    // Saved files - a blob is its content and its type, its object URL is the saved file's index, and its revocation's
    // timeout is called immediately
    window.savedFiles = [];
    window.Blob = class {
        constructor([content], {type}) {
            this.content = content;
            this.type = type;
        }
    };
    window.URL.createObjectURL = (blob) => `blob:${window.savedFiles.push({'name': null, blob, 'revoked': false}) - 1}`;
    window.URL.revokeObjectURL = (url) => {
        window.savedFiles[Number(url.slice(5))].revoked = true;
    };
    window.HTMLAnchorElement.prototype.click = function click() {
        window.savedFiles[Number(this.href.slice(5))].name = this.download;
    };
    window.setTimeout = (callback) => {
        callback();
    };
    return window;
}


// Fail a window's local storage's saves and deletes (e.g. it's full)
export function failStorage(window) {
    const fail = () => {
        throw new Error('The quota has been exceeded.');
    };
    window.Storage.prototype.setItem = fail;
    window.Storage.prototype.removeItem = fail;
}


// Get the page's text
export function pageText(window) {
    return window.document.getElementById('app').textContent;
}


// Get the text of each of an element's (or a document's) elements that match a selector
export function elementsText(root, selector) {
    return [...root.querySelectorAll(selector)].map((element) => element.textContent);
}


// Get the page's message - null if none
export function pageMessage(window) {
    const message = window.document.querySelector('.message');
    return message !== null ? message.textContent : null;
}


// Get the page's tables' text - each table's rows' cells' text
export function tablesText(window) {
    return [...window.document.querySelectorAll('table')].map(
        (table) => [...table.querySelectorAll('tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    );
}


// Get the page's links - each link's [text, href]
export function pageLinks(window) {
    return [...window.document.querySelectorAll('#app a')].map((link) => [link.textContent, link.getAttribute('href')]);
}


// Click the page's button with the text
export function clickButton(window, label) {
    [...window.document.querySelectorAll('button')].find((button) => button.textContent === label).click();
}


// Set an input's value - and, optionally, dispatch its change event
export function setInput(window, id, value, change) {
    const input = window.document.getElementById(id);
    input.value = value;
    if (change) {
        input.dispatchEvent(new window.Event('change'));
    }
}
