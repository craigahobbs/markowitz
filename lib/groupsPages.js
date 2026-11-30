// The groups and group pages - the built-in stock groups (data/groups.json) can't be changed, and the custom stock
// groups are stored in the browser

import {
    allGroups, argsURL, errorMessage, findGroup, groupStocks, inputValue, navigate, plural, renderPage, stocksTable
} from './common.js';
import {button, buttonLink, html, link, table, text, textInput} from './dom.js';
import {loadGroups, saveGroups} from './store.js';
import {normalizeSymbols, parseList} from './stocks.js';


// The group form's text input IDs
const nameInputID = 'markowitz-group-name';
const symbolsInputID = 'markowitz-group-symbols';

//
// Groups page
//


// The groups page - the handlers render it with the form
export function groupsPage(app, args, message, form = {'name': '', 'symbols': ''}) {
    renderPage(app, 'Groups', null, message, [
        // The groups table
        table(
            [{'name': 'Group'}, {'name': 'Stocks', 'align': 'right'}, {'name': 'Type'}],
            allGroups(app).map((group) => [
                link(group.name, argsURL({'page': 'group', 'group': group.name})),
                String(group.symbols.length),
                group.custom ? 'Custom' : 'Built-in'
            ])
        ),

        // The new group form
        html('h2', null, text('New Group')),
        html('p', null, text(
            'A custom group\'s stocks are any of the built-in groups\' stocks - the stocks with prices (see the Stocks page). ' +
            'Custom groups are stored in this browser.'
        )),
        textInput(nameInputID, 'Name', form.name, 40),
        textInput(symbolsInputID, 'Stock symbols, separated by spaces or commas', form.symbols, 80),
        html('p', null, button('Create Group', () => onCreateGroup(app, args)))
    ]);
}


// Parse a group's stock symbols text - null if invalid
function parseSymbols(symbolsText) {
    const symbols = normalizeSymbols(parseList(symbolsText));
    return symbols.length >= 1 && symbols.length <= 1000 && symbols.every((symbol) => symbol.length <= 20) ? symbols : null;
}


// Save a custom group - returns false on failure
function saveGroup(app, name, symbols) {
    return saveGroups(app.window, [...loadGroups(app.window).filter((group) => group.name !== name), {name, symbols}]);
}


// Create a group
function onCreateGroup(app, args) {
    const form = {'name': inputValue(app, nameInputID), 'symbols': inputValue(app, symbolsInputID)};
    const name = form.name.trim();
    const symbols = parseSymbols(form.symbols);
    if (name.length < 1 || name.length > 100 || symbols === null) {
        groupsPage(app, args, 'Enter a group name and one to one thousand stock symbols.', form);
    } else if (findGroup(allGroups(app), name) !== null) {
        groupsPage(app, args, `The group "${name}" exists.`, form);
    } else if (!saveGroup(app, name, symbols)) {
        groupsPage(app, args, 'The group could not be stored - the browser\'s storage is full or unavailable.', form);
    } else {
        navigate(app, {'page': 'group', 'group': name}, null);
    }
}


//
// Group page
//


export function groupPage(app, args, message) {
    const group = findGroup(allGroups(app), args.group);
    if (group === null) {
        renderPage(app, 'Group', {'page': 'groups'}, message, errorMessage('The group doesn\'t exist.'));
        return;
    }
    const {name, symbols, custom} = group;
    const {stocks, missing} = groupStocks(app, group);
    renderPage(app, name, {'page': 'groups'}, message, [
        // The group's summary and actions
        html('ul', null, [
            html('li', null, [html('b', null, text('Stocks:')), text(` ${symbols.length}`)]),
            html('li', null, [html('b', null, text('Type:')), text(custom ? ' Custom' : ' Built-in')]),
            missing.length ? html('li', null, [html('b', null, text('Stocks without prices:')), text(` ${missing.join(', ')}`)]) : null
        ]),
        html('p', null, [
            buttonLink('New Run', argsURL({'page': 'new', 'group': name})),
            custom ? [text(' '), button('Delete', () => onDeleteGroup(app, args, name))] : null
        ]),

        // The group's stock symbols - a custom group's can be changed
        html('h2', null, text('Stock Symbols')),
        custom ? [
            textInput(symbolsInputID, 'Stock symbols, separated by spaces or commas', symbols.join(' '), 80),
            html('p', null, button('Save', () => onSaveGroup(app, args, name)))
        ] : html('p', null, text(symbols.join(' '))),

        // The stocks table
        html('h2', null, text(`${plural(stocks.length, 'Stock')} with Prices`)),
        stocksTable(stocks)
    ]);
}


// Save a custom group's stock symbols
function onSaveGroup(app, args, name) {
    const symbols = parseSymbols(inputValue(app, symbolsInputID));
    if (symbols === null) {
        groupPage(app, args, 'Enter one to one thousand stock symbols.');
    } else {
        groupPage(app, args, saveGroup(app, name, symbols) ? 'Saved the group.' : 'The group could not be saved.');
    }
}


// Delete a custom group
function onDeleteGroup(app, args, name) {
    if (!saveGroups(app.window, loadGroups(app.window).filter((group) => group.name !== name))) {
        groupPage(app, args, 'The group could not be deleted.');
        return;
    }
    navigate(app, {'page': 'groups'}, null);
}
