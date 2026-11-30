// The runs - a run's stock selection, its analysis period's months, its creation, and the runs file
//
// A run is {"id", "name", "created", "group", "symbols", "endMonth", "months", "horizon", "targets", "stocks",
// "portfolios", "excluded"} - its stock group's name, its portfolio stocks (the group's stocks with a price for every
// month of the analysis period), the analysis period's last month and its number of months, the projection's number of
// months (following the analysis period), the target annual returns (in percent), the stocks' statistics and the
// portfolios (one for each target return - see analysis.js), and the stocks excluded from the run and why.

import {missingMonth, monthString, priceRelatives} from './stocks.js';


// The fraction of a run's stocks with prices through its default end month - the other stocks' prices end earlier
// (e.g. a delisted or stale stock), so they're excluded rather than ending the analysis period early
export const runEndFraction = 0.9;

// The months a run's analysis period needs beyond its number of stocks. Each stock's monthly returns are measured
// about their trend, which takes two degrees of freedom from the months - with fewer months, the stocks' covariance
// matrix is singular.
export const runMonthsExtra = 2;

// The minimum and maximum number of months in a run's analysis period
export const runMonthsMin = 6;
export const runMonthsMax = 600;

// The months per stock of a run's recommended analysis period - with fewer, the stocks' covariance is estimated from
// too few months, and the portfolios' risk is unreliable
export const runMonthsPerStock = 2;


// Get a run's default end month index - the latest month for which most stocks (the end fraction) have a price, or the
// last month for which every stock has a price if there are fewer than ten stocks. Returns null if no stock has prices.
export function runEndIndex(symbols, stocks) {
    const lastIndexes = symbols.filter((symbol) => stocks.has(symbol)).map((symbol) => stocks.get(symbol).lastIndex).
        sort((indexA, indexB) => indexB - indexA);
    return lastIndexes.length ? lastIndexes[Math.ceil(runEndFraction * lastIndexes.length) - 1] : null;
}


// Get the most stocks a run can have for the months in its analysis period
export function runStocksMax(months) {
    return months - runMonthsExtra;
}


// Select a run's stocks - the stocks, not excluded, with prices from the analysis period's start month (the month
// before its first month) to its end month. The end month index defaults (null) to the stocks' (not excluded) default
// end month. Returns {"endIndex": monthIndex, "symbols": symbols, "excluded": exclusions} - the end month index is null
// if no stock has prices. An excluded stock without prices for the analysis period is excluded for its prices.
export function runSelect(symbols, stocks, endIndexArg, months, exclude) {
    const endIndex = endIndexArg ?? runEndIndex(symbols.filter((symbol) => !exclude.includes(symbol)), stocks);
    const included = [];
    const excluded = [];
    for (const symbol of symbols) {
        const stock = stocks.get(symbol);
        let reason = null;
        if (!stocks.has(symbol)) {
            reason = 'No prices';
        } else if (stock.firstIndex > endIndex - months) {
            reason = `Prices start in ${stock.firstMonth}`;
        } else if (stock.lastIndex < endIndex) {
            reason = `Prices end in ${stock.lastMonth}`;
        } else if (exclude.includes(symbol)) {
            reason = 'Excluded by the user';
        }
        if (reason !== null) {
            excluded.push({symbol, reason});
        } else {
            included.push(symbol);
        }
    }
    return {endIndex, 'symbols': included, excluded};
}


// Compute a run's minimum and recommended analysis period months - the fewest months for which the stocks with a price
// for every month are no more than a run can have, and no more than recommended (more months exclude more stocks). The
// end month index defaults (null) to the stocks' default end month. Returns {"months": months, "count": stockCount,
// "recommended": months, "recommendedCount": stockCount} - the months are null if more than the maximum, and each count
// is the stocks with a price for every one of its months (the maximum months, if they're null).
export function runMinimumMonths(symbols, stocks, endIndexArg) {
    const endIndex = endIndexArg ?? runEndIndex(symbols, stocks);

    // The number of months of prices each stock has through the end month, in increasing order
    const priceMonths = symbols.filter((symbol) => stocks.has(symbol) && stocks.get(symbol).lastIndex >= endIndex).
        map((symbol) => endIndex - stocks.get(symbol).firstIndex).
        sort((monthsA, monthsB) => monthsA - monthsB);

    // Find the fewest months with no more stocks than a run can have, and the fewest (no fewer than the minimum) with
    // no more than recommended
    let minimumMonths = null;
    let minimumCount = null;
    let recommendedMonths = null;
    let count = 0;
    let ixPriceMonths = 0;
    for (let months = runMonthsMin; months <= runMonthsMax && recommendedMonths === null; months++) {
        while (ixPriceMonths < priceMonths.length && priceMonths[ixPriceMonths] < months) {
            ixPriceMonths += 1;
        }
        count = priceMonths.length - ixPriceMonths;
        if (minimumMonths === null && count <= runStocksMax(months)) {
            minimumMonths = months;
            minimumCount = count;
        }
        if (minimumMonths !== null && count * runMonthsPerStock <= months) {
            recommendedMonths = months;
        }
    }
    return {'months': minimumMonths, 'count': minimumCount ?? count, 'recommended': recommendedMonths, 'recommendedCount': count};
}


// Create a run from a run request - {"name", "group", "exclude", "endIndex", "months", "horizon", "targets"}, where the
// group is the stock group ({"name", "symbols"}), the excluded stocks are the group's stocks to exclude, and the end
// month index is null for the default end month (the latest month for which most stocks, not excluded, have a price).
// Returns {"error": message}, or {"run": run, "job": job} - the run, without its stocks' statistics and portfolios, and
// the analysis job that computes them (see runAnalysis).
export function createRun({name, group, exclude, 'endIndex': endIndexArg, months, horizon, targets}, stocks, id, created) {
    // Select the stocks, not excluded, with prices for the analysis period
    const selection = runSelect(group.symbols, stocks, endIndexArg, months, exclude);
    const {endIndex, excluded} = selection;

    // Compute the stocks' monthly price relatives over the analysis period and the projection - exclude the stocks
    // missing a month's price
    const symbols = [];
    const relatives = [];
    const horizonRelatives = [];
    for (const symbol of selection.symbols) {
        const stock = stocks.get(symbol);
        const month = missingMonth(stock, endIndex - months, endIndex);
        if (month !== null) {
            excluded.push({symbol, 'reason': `No price for ${month}`});
        } else {
            symbols.push(symbol);
            relatives.push(priceRelatives(stock, endIndex - months, months));
            horizonRelatives.push(priceRelatives(stock, endIndex, horizon));
        }
    }
    if (symbols.length < 2) {
        return {'error': 'Fewer than two of the group\'s stocks have prices for the analysis period.'};
    }

    // The covariance matrix of the residuals about the stocks' trends is singular if there are too many stocks for the
    // months
    if (symbols.length > runStocksMax(months)) {
        return {'error': `There are too many of the group's stocks with prices for the analysis period (${symbols.length}) for ` +
            `its months (${months}) - a run needs at least ${runMonthsExtra} more months than stocks. Increase the months in ` +
            'the analysis period, or exclude stocks.'};
    }

    return {
        'run': {
            id,
            name,
            created,
            'group': group.name,
            symbols,
            'endMonth': monthString(endIndex),
            months,
            horizon,
            targets,
            'stocks': [],
            'portfolios': [],
            'excluded': excluded.sort((exclusionA, exclusionB) => (exclusionA.symbol < exclusionB.symbol ? -1 : 1))
        },
        'job': {symbols, relatives, horizonRelatives, horizon, targets}
    };
}


//
// The runs file - runs saved to disk, {"markowitz": "runs", "runs": [run]}
//


// The runs file's type
const runsFileType = 'runs';


// The run type (see isValid)
const runType = {
    'id': 'string',
    'name': 'string',
    'created': 'string',
    'group': 'string',
    'symbols': ['string'],
    'endMonth': 'string',
    'months': 'number',
    'horizon': 'number',
    'targets': ['number'],
    'stocks': [{'symbol': 'string', 'expectedReturn': 'number', 'variance': 'number', 'realizedReturn?': 'number'}],
    'portfolios': [{
        'target': 'number',
        'solved': 'boolean',
        'allocations': [{'symbol': 'string', 'weight': 'number'}],
        'deleted': ['string'],
        'deletedWeights': ['number'],
        'variance?': 'number',
        'realizedReturn?': 'number'
    }],
    'excluded': [{'symbol': 'string', 'reason': 'string'}]
};


// Validate a value with a type - "string", "number" (finite), or "boolean"; an array of its values' type; or an object
// of its members' types (a member name that ends with "?" is optional)
export function isValid(value, type) {
    if (typeof type === 'string') {
        return typeof value === type && (type !== 'number' || Number.isFinite(value));
    } else if (Array.isArray(type)) {
        return Array.isArray(value) && value.every((item) => isValid(item, type[0]));
    }
    return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.entries(type).every(([key, memberType]) => {
        const name = key.replace(/\?$/u, '');
        return Object.hasOwn(value, name) ? isValid(value[name], memberType) : name !== key;
    });
}


// Is a value a run? Its ID isn't empty, its created time is a datetime, and it has a portfolio for each target return -
// with a variance, if solved.
export function isRun(value) {
    return isValid(value, runType) && value.id !== '' && !Number.isNaN(Date.parse(value.created)) &&
        value.portfolios.length === value.targets.length &&
        value.portfolios.every((portfolio) => !portfolio.solved || 'variance' in portfolio);
}


// Create a runs file's text
export function runsFileText(runs) {
    return JSON.stringify({'markowitz': runsFileType, runs});
}


// Parse a runs file's text - returns the runs, or null if it isn't a runs file
export function parseRunsFile(text) {
    try {
        const file = JSON.parse(text);
        return isValid(file, {'markowitz': 'string', 'runs': [{}]}) && file.markowitz === runsFileType && file.runs.every(isRun)
            ? file.runs : null;
    } catch {
        return null;
    }
}
