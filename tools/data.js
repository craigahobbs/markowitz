// The stock data tool - downloads the monthly prices of the stock groups' stocks (data/groups.json) from Yahoo Finance's
// chart API, and writes the stock data (data/stocks.json - see loadData). "make data" runs it.

import {monthString, normalizeSymbols} from '../lib/stocks.js';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';


// The stock price download URL - Yahoo Finance's chart API. Its "range=max" downsamples long histories, so request
// every month since 1900 explicitly. It rejects requests without a user agent.
const yahooURL = 'https://query1.finance.yahoo.com/v8/finance/chart/';
const yahooQuery = '?period1=-2208988800&period2=9999999999&interval=1mo';
const yahooHeaders = {'User-Agent': 'Mozilla/5.0 (compatible)'};

// Half a day, in seconds
const halfDaySeconds = 43200;

// The number of stocks downloaded at once
const chunkSize = 10;

// The significant digits of a stock data price - Yahoo Finance's prices are single-precision
const pricePrecision = 7;


// Get the month index of a POSIX timestamp, in seconds
export function timestampMonthIndex(timestamp) {
    const date = new Date(timestamp * 1000);
    return date.getUTCFullYear() * 12 + date.getUTCMonth();
}


// Parse a stock's Yahoo Finance chart API monthly response - returns {"stock": stockData}, or {"error": message} on
// failure (with "retry" true if the download failed). The month of the latest trade is incomplete, so it's excluded
// (and so are any later months) - a stock first traded this month has no prices until next month.
export function parseYahoo(symbol, responseText) {
    // A stock without prices has no timestamps or adjusted prices
    let chartResult;
    try {
        const [{meta, timestamp = [], indicators}] = JSON.parse(responseText).chart.result;
        const [{adjclose = []}] = indicators.adjclose;
        chartResult = {meta, timestamp, adjclose};
    } catch {
        return {'error': `Download failed - is "${symbol}" a Yahoo Finance symbol? If so, try again later.`, 'retry': true};
    }
    const {meta, timestamp, adjclose} = chartResult;
    const currentIndex = timestampMonthIndex(meta.regularMarketTime + meta.gmtoffset);

    // Map each month to its last price. A month's price is at the exchange's local midnight on the month's first day,
    // but the offset is the latest trade's - in or out of daylight saving time - so round to the nearest local day. The
    // latest trade's price is at its time, which rounds into its month, or the next.
    const prices = new Map();
    let hasIncomplete = false;
    for (const [ixTimestamp, monthTimestamp] of timestamp.entries()) {
        const index = timestampMonthIndex(monthTimestamp + meta.gmtoffset + halfDaySeconds);
        const price = adjclose[ixTimestamp];
        if (price > 0) {
            if (index < currentIndex) {
                prices.set(index, Number(price.toPrecision(pricePrecision)));
            } else {
                hasIncomplete = true;
            }
        }
    }
    if (!prices.size) {
        return {'error': hasIncomplete
            ? `No complete month of prices yet - its prices start in ${monthString(currentIndex)}, the current month`
            : `Yahoo Finance has no prices for "${symbol}"`};
    }

    // The stock data - a price for each month from the first to the last, null for a month without one
    const firstIndex = Math.min(...prices.keys());
    const lastIndex = Math.max(...prices.keys());
    return {'stock': {
        symbol,
        'name': meta.longName ?? meta.shortName ?? '',
        'currency': meta.currency ?? '',
        'firstMonth': monthString(firstIndex),
        'prices': Array.from({'length': lastIndex - firstIndex + 1}, (_value, ixPrice) => prices.get(firstIndex + ixPrice) ?? null)
    }};
}


// Download a stock's monthly prices - returns its parsed download (see parseYahoo)
function downloadStock(symbol, fetch) {
    return fetch(yahooURL + encodeURIComponent(symbol) + yahooQuery, {'headers': yahooHeaders}).
        then((response) => response.text()).
        catch(() => null).
        then((responseText) => parseYahoo(symbol, responseText));
}


// Create the stock data's text - a line for each stock
export function stockDataText(updated, stocks) {
    return `{"updated": ${JSON.stringify(updated)}, "stocks": [\n${stocks.map((stock) => JSON.stringify(stock)).join(',\n')}\n]}\n`;
}


// Download the stock groups' stocks' prices and write the stock data - returns the exit status. The options are the
// stock data directory ("dir"), the fetch function ("fetch"), the log function ("log"), the current time ("now"), and
// the time to wait, in milliseconds, before the failed downloads are tried again ("retryDelay"). A stock whose download
// fails keeps its current prices.
export async function main({dir, fetch, log, now, retryDelay}) {
    // The stock groups' stocks
    const groups = JSON.parse(await readFile(join(dir, 'groups.json'), 'utf-8'));
    const symbols = normalizeSymbols(groups.flatMap((group) => group.symbols));

    // The current stock data's stocks, if any
    const currentStocks = await readFile(join(dir, 'stocks.json'), 'utf-8').
        then((text) => new Map(JSON.parse(text).stocks.map((stock) => [stock.symbol, stock]))).
        catch(() => new Map());

    // Download stocks' prices, a chunk at a time - returns the map of failed stock to its parsed download
    const stocks = new Map();
    const download = async (downloadSymbols) => {
        const failed = new Map();
        for (let ixSymbol = 0; ixSymbol < downloadSymbols.length; ixSymbol += chunkSize) {
            const chunk = downloadSymbols.slice(ixSymbol, ixSymbol + chunkSize);
            const results = await Promise.all(chunk.map((symbol) => downloadStock(symbol, fetch)));
            for (const [ixResult, result] of results.entries()) {
                if ('stock' in result) {
                    stocks.set(chunk[ixResult], result.stock);
                } else {
                    failed.set(chunk[ixResult], result);
                }
            }
        }
        return failed;
    };

    // Download the stocks' prices - the failed downloads are tried again
    log(`Downloading ${symbols.length} stocks' prices...`);
    const failed = await download(symbols);
    const retrySymbols = [...failed.keys()].filter((symbol) => failed.get(symbol).retry);
    if (retrySymbols.length) {
        log(`Trying ${retrySymbols.length} failed stocks again...`);
        await sleep(retryDelay);
        for (const [symbol, result] of await download(retrySymbols)) {
            failed.set(symbol, result);
        }
    }
    const updatedCount = stocks.size;
    if (!updatedCount) {
        log('Failed to download the stocks\' prices - is Yahoo Finance available?');
        return 1;
    }

    // The failed stocks (those not downloaded again) keep their current prices
    for (const [symbol, {error}] of [...failed].filter(([failedSymbol]) => !stocks.has(failedSymbol))) {
        if (currentStocks.has(symbol)) {
            stocks.set(symbol, currentStocks.get(symbol));
            log(`Failed to update ${symbol} - kept its prices: ${error}`);
        } else {
            log(`Failed to download ${symbol}: ${error}`);
        }
    }

    // Write the stock data
    const stockData = symbols.filter((symbol) => stocks.has(symbol)).map((symbol) => stocks.get(symbol));
    await writeFile(join(dir, 'stocks.json'), stockDataText(now.toISOString(), stockData));
    log(`Updated ${updatedCount} of ${symbols.length} stocks`);
    return 0;
}
