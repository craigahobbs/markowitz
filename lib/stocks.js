// The stocks - the stock symbols, the months, the stocks' monthly prices, and the stock data (data/stocks.json and
// data/groups.json)


// Normalize stock symbols - uppercase, unique, and sorted
export function normalizeSymbols(symbols) {
    return [...new Set(symbols.map((symbol) => symbol.toUpperCase()))].sort();
}


// Compare text, for sorting
export function compareText(textA, textB) {
    return textA < textB ? -1 : Number(textA > textB);
}


// Compare objects by name, for sorting
export function compareName(objectA, objectB) {
    return compareText(objectA.name, objectB.name);
}


// Split a list text on spaces and commas
export function parseList(text) {
    return text.split(/[\s,]+/u).filter((item) => item !== '');
}


//
// Months - a month string is "YYYY-MM" and a month index is the number of months since year zero
//


const rMonth = /^(?<year>\d{4})-(?<month>\d{2})$/u;


// Parse a month string to a month index - null if invalid
export function monthIndex(month) {
    const match = rMonth.exec(month);
    const monthNumber = match !== null ? Number(match.groups.month) : 0;
    return monthNumber >= 1 && monthNumber <= 12 ? Number(match.groups.year) * 12 + monthNumber - 1 : null;
}


// Format a month index as a month string
export function monthString(index) {
    return `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}`;
}


//
// Stocks - a stock is {"symbol", "name", "currency", "firstMonth", "lastMonth", "monthCount", "firstIndex",
// "lastIndex", "prices"}. Its prices are the month-end prices, adjusted for splits and dividends, of every month from
// its first month to its last - null for a month without a price.
//


// Create a stock from its stock data - {"symbol", "name", "currency", "firstMonth", "prices"}
export function createStock({symbol, name, currency, firstMonth, prices}) {
    const firstIndex = monthIndex(firstMonth);
    const lastIndex = firstIndex + prices.length - 1;
    return {
        symbol,
        name,
        currency,
        firstMonth,
        'lastMonth': monthString(lastIndex),
        'monthCount': prices.filter((price) => price !== null).length,
        firstIndex,
        lastIndex,
        prices
    };
}


// Get a stock's price for a month - null if it has none
export function stockPrice(stock, index) {
    return stock.prices[index - stock.firstIndex] ?? null;
}


// Get the first month, from a start month to an end month, for which a stock has no price - null if it has a price for
// every month
export function missingMonth(stock, startIndex, endIndex) {
    for (let index = startIndex; index <= endIndex; index++) {
        if (stockPrice(stock, index) === null) {
            return monthString(index);
        }
    }
    return null;
}


// Compute a stock's monthly price relatives (the ratio of a month's price to the prior month's) for the months
// following a month - null if a month has no price
export function priceRelatives(stock, startIndex, count) {
    const relatives = [];
    for (let index = startIndex + 1; index <= startIndex + count; index++) {
        const pricePrior = stockPrice(stock, index - 1);
        const price = stockPrice(stock, index);
        if (pricePrior === null || price === null) {
            return null;
        }
        relatives.push(price / pricePrior);
    }
    return relatives;
}


//
// The stock data
//


// The stock data files' URLs, relative to the application
export const stocksURL = 'data/stocks.json';
export const groupsURL = 'data/groups.json';


// Load the stock data - the stocks (data/stocks.json - {"updated": datetime, "stocks": [stockData]}) and the built-in
// stock groups (data/groups.json - [{"name", "symbols"}]). Returns {"updated": datetime, "firstMonth": month,
// "lastMonth": month, "stocks": Map(symbol, stock), "groups": [group]} - the time the prices were downloaded, the
// earliest and the latest months with a price, the stocks in symbol order, and the groups in name order - or null on
// failure.
export async function loadData(fetch) {
    try {
        const [stockData, groups] = await Promise.all([stocksURL, groupsURL].map(async (url) => {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to load "${url}"`);
            }
            return response.json();
        }));
        const stocks = stockData.stocks.map(createStock);
        return {
            'updated': stockData.updated,
            'firstMonth': monthString(Math.min(...stocks.map((stock) => stock.firstIndex))),
            'lastMonth': monthString(Math.max(...stocks.map((stock) => stock.lastIndex))),
            'stocks': new Map(stocks.map((stock) => [stock.symbol, stock])),
            'groups': groups.map(({name, symbols}) => ({name, 'symbols': normalizeSymbols(symbols)})).sort(compareName)
        };
    } catch {
        return null;
    }
}
