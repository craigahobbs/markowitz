// The application's common page helpers. The application object, "app", is {"window", "data", "hash", "worker",
// "render"} - the stock data (null if it failed to load - see loadData), the rendered page's location hash, the running
// run's analysis worker (null if none), and the function that renders the location's page ("render(message)").

import {html, link, renderElements, table, text} from './dom.js';
import {compareName} from './stocks.js';
import {loadGroups} from './store.js';


// The time, in milliseconds, after which a saved file's object URL is revoked - its download has started
const saveFileTimeout = 60000;


// Parse a location hash's page arguments
export function parseArgs(hash) {
    return Object.fromEntries(new URLSearchParams(hash.slice(1)));
}


// Create a page's URL from its arguments
export function argsURL(args) {
    return `#${new URLSearchParams(args)}`;
}


// Go to a page, with a message (null for none)
export function navigate(app, args, message) {
    app.window.location.hash = argsURL(args);
    app.render(message);
}


// Stop the running run's analysis worker, if any
export function stopWorker(app) {
    if (app.worker !== null) {
        app.worker.terminate();
        app.worker = null;
    }
}


// The application's documentation - the menu's "About" link
const aboutURL = 'https://github.com/craigahobbs/markowitz#readme';

// The menu - each item's label, page, and page arguments
const menuItems = [
    ['Runs', 'runs', {}],
    ['New Run', 'new', {'page': 'new'}],
    ['Stocks', 'stocks', {'page': 'stocks'}],
    ['Groups', 'groups', {'page': 'groups'}]
];


// Render a page - its title, its "Back" link (the link's page arguments - null for none), the menu and the stock data's
// months and update (if it's loaded), its message (null for none), and its content's element models
export function renderPage(app, title, back, message, elements) {
    const {document} = app.window;
    const {data} = app;
    document.title = title;

    // The location's menu item, if it's a menu item's page (with no other arguments), isn't a link
    const args = parseArgs(app.hash);
    const menuPage = Object.keys(args).length <= 1 ? args.page ?? 'runs' : null;
    renderElements(document.getElementById('app'), [
        back !== null ? html('p', null, link('Back', argsURL(back))) : null,
        html('h1', null, text(title)),
        html('nav', null, [
            html('span', null, [
                menuItems.map(([label, page, pageArgs]) => [
                    page === menuPage ? html('b', {'aria-current': 'page'}, text(label)) : link(label, argsURL(pageArgs)),
                    text(' | ')
                ]),
                link('About', aboutURL)
            ]),
            data !== null ? html('span', {'class': 'note'}, text(
                `Prices from ${data.firstMonth} through ${data.lastMonth} - updated ${datetimeText(data.updated).slice(0, 10)}`
            )) : null
        ]),
        messageBox(message),
        elements
    ]);
}


// A message's model - nothing if the message is null
export function messageBox(message) {
    return message !== null ? html('p', {'class': 'message'}, text(message)) : null;
}


// The models of a bold label and its value - text, or element models
export function labeled(label, value) {
    return [html('b', null, text(`${label}:`)), text(' '), typeof value === 'string' ? text(value) : value];
}


// An error message's model
export function errorMessage(message) {
    return html('p', null, labeled('Error', message));
}


// A summary list's model - the items are [label, value] (see labeled), or null (nothing)
export function summaryList(items) {
    return html('ul', null, items.filter((item) => item !== null).map(([label, value]) => html('li', null, labeled(label, value))));
}


// Get a text input's value
export function inputValue(app, id) {
    return app.window.document.getElementById(id).value;
}


// Save a JSON file to disk - the browser downloads it
export function saveFile(app, name, content) {
    const {window} = app;
    const url = window.URL.createObjectURL(new window.Blob([content], {'type': 'application/json'}));
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
    }, saveFileTimeout);
}


//
// Stock groups - a group is {"name", "symbols", "custom"}
//


// Get the stock groups, in name order - the built-in groups, and the custom groups (those without a built-in group's
// name)
export function allGroups(app) {
    const groups = app.data.groups.map((group) => ({...group, 'custom': false}));
    const names = new Set(groups.map((group) => group.name));
    const customGroups = loadGroups(app.window).filter((group) => !names.has(group.name));
    return [...groups, ...customGroups.map((group) => ({...group, 'custom': true}))].sort(compareName);
}


// Find a stock group by name - null if not found
export function findGroup(groups, name) {
    return groups.find((group) => group.name === name) ?? null;
}


// Get a group's stocks (those with prices) and its stock symbols without prices
export function groupStocks(app, group) {
    const {stocks} = app.data;
    return {
        'stocks': group.symbols.filter((symbol) => stocks.has(symbol)).map((symbol) => stocks.get(symbol)),
        'missing': group.symbols.filter((symbol) => !stocks.has(symbol))
    };
}


//
// Tables and formatting
//


// A stock page link's model
export function stockLink(symbol) {
    return link(symbol, argsURL({'page': 'stock', symbol}));
}


// The stocks table's model
export function stocksTable(stocks) {
    return table(
        ['Stock', 'Name', 'First Month', 'Last Month', 'Months'],
        stocks.map((stock) => [stockLink(stock.symbol), stock.name, stock.firstMonth, stock.lastMonth, String(stock.monthCount)]),
        {'Months': 'right'}
    );
}


// Format a count of things (e.g. "1 stock" or "2 stocks")
export function plural(count, noun) {
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
}


// Format a percent value
export function percentText(value) {
    return `${value.toFixed(2)}%`;
}


// Format a target return - a percent value without its fraction's trailing zeros (e.g. "5%" or "7.5%")
export function targetText(target) {
    return `${Number(target.toFixed(2))}%`;
}


// Format a run's analysis period
export function periodText(run) {
    return `${run.months} months to ${run.endMonth}`;
}


// Format a datetime string as a local "YYYY-MM-DD HH:MM" string
export function datetimeText(datetime) {
    const date = new Date(datetime);
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
