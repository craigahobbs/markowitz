// The stocks and stock pages

import {datetimeText, errorMessage, plural, renderPage, stocksTable} from './common.js';
import {html, text} from './dom.js';
import {lineChart, logAxis, monthAxis} from './chart.js';


//
// Stocks page
//


export function stocksPage(app, _args, message) {
    const stocks = [...app.data.stocks.values()];
    renderPage(app, 'Stocks', null, message, [
        html('p', null, text(
            `The monthly prices of ${plural(stocks.length, 'stock')} - the stock groups' stocks - from ${app.data.firstMonth} ` +
            `through ${app.data.lastMonth}, adjusted for splits and dividends. They were downloaded from Yahoo Finance on ${
                datetimeText(app.data.updated)}.`
        )),
        stocksTable(stocks)
    ]);
}


//
// Stock page
//


export function stockPage(app, args, message) {
    const stock = app.data.stocks.get(args.symbol);
    if (!stock) {
        renderPage(app, 'Stock', {'page': 'stocks'}, message, errorMessage('The stock has no prices.'));
        return;
    }

    // The stock's months with prices
    const points = stock.prices.map((price, ixPrice) => [stock.firstIndex + ixPrice, price]).filter(([, price]) => price !== null);
    renderPage(app, stock.symbol, {'page': 'stocks'}, message, [
        // The stock's summary
        html('ul', null, [
            html('li', null, [html('b', null, text('Name:')), text(` ${stock.name}`)]),
            html('li', null, [html('b', null, text('Currency:')), text(` ${stock.currency}`)]),
            html('li', null, [
                html('b', null, text('Months:')),
                text(` ${stock.monthCount}, ${stock.firstMonth} to ${stock.lastMonth}`)
            ])
        ]),

        // The monthly price chart
        html('h2', null, text('Monthly Price')),
        lineChart(
            points,
            monthAxis('Month', points.map(([index]) => index)),
            logAxis('Price (adjusted)', points.map(([, price]) => price))
        )
    ]);
}
