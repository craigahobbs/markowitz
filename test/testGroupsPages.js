import {clickButton, createWindow, failStorage, pageLinks, pageText, setInput, tablesText} from './helpers.js';
import {loadGroups, saveGroups} from '../lib/store.js';
import {strict as assert} from 'node:assert';
import {main} from '../lib/app.js';
import test from 'node:test';


// The test custom group
const testCustomGroup = {'name': 'Pair', 'symbols': ['A', 'XYZ']};


// Get the page's message - null if none
function pageMessage(window) {
    const message = window.document.querySelector('.message');
    return message !== null ? message.textContent : null;
}


// Create a group with the groups page's form - returns the page's message
function createGroup(window, name, symbols) {
    setInput(window, 'markowitz-group-name', name, false);
    setInput(window, 'markowitz-group-symbols', symbols, false);
    clickButton(window, 'Create Group');
    return pageMessage(window);
}


//
// Groups page
//


test('groupsPage', async () => {
    // A custom group with a built-in group's name is ignored
    const window = createWindow('#page=groups');
    saveGroups(window, [testCustomGroup, {'name': 'Test', 'symbols': ['A']}]);
    await main(window);
    assert.equal(window.document.title, 'Groups');
    assert.deepEqual(tablesText(window), [[
        ['Group', 'Stocks', 'Type'],
        ['Pair', '2', 'Custom'],
        ['Test', '4', 'Built-in'],
        ['Wide', '8', 'Built-in']
    ]]);
    assert.deepEqual(pageLinks(window).slice(4), [
        ['Pair', '#page=group&group=Pair'],
        ['Test', '#page=group&group=Test'],
        ['Wide', '#page=group&group=Wide']
    ]);

    // The new group form
    assert.equal(window.document.querySelector('h2').textContent, 'New Group');
    assert.deepEqual(
        [...window.document.querySelectorAll('label')].map((label) => label.textContent),
        ['Name', 'Stock symbols, separated by spaces or commas']
    );
    assert.equal(window.document.getElementById('markowitz-group-name').value, '');
    assert.equal(window.document.getElementById('markowitz-group-symbols').value, '');
});


test('groupsPage, create group', async () => {
    const window = createWindow('#page=groups');
    await main(window);
    assert.equal(createGroup(window, ' Tech & More ', 'a, gap xyz A'), null);
    assert.equal(window.location.hash, '#page=group&group=Tech+%26+More');
    assert.equal(window.document.title, 'Tech & More');
    assert.deepEqual(loadGroups(window), [{'name': 'Tech & More', 'symbols': ['A', 'GAP', 'XYZ']}]);
});


test('groupsPage, create group errors', async () => {
    const window = createWindow('#page=groups');
    saveGroups(window, [testCustomGroup]);
    await main(window);

    // An invalid name or stock symbols - the form is kept
    const invalid = 'Enter a group name and one to one thousand stock symbols.';
    assert.equal(createGroup(window, ' ', 'A B'), invalid);
    assert.equal(createGroup(window, 'x'.repeat(101), 'A B'), invalid);
    assert.equal(createGroup(window, 'Tech', ' , '), invalid);
    assert.equal(createGroup(window, 'Tech', `A ${'B'.repeat(21)}`), invalid);
    assert.equal(createGroup(window, 'Tech', Array.from({'length': 1001}, (_value, ixSymbol) => `S${ixSymbol}`).join(' ')), invalid);
    assert.equal(window.document.getElementById('markowitz-group-name').value, 'Tech');
    assert.equal(window.document.getElementById('markowitz-group-symbols').value.startsWith('S0 S1 S2 '), true);

    // A group that exists - built-in or custom
    assert.equal(createGroup(window, 'Test', 'A B'), 'The group "Test" exists.');
    assert.equal(createGroup(window, 'Pair', 'A B'), 'The group "Pair" exists.');

    // The storage is full
    failStorage(window);
    assert.equal(createGroup(window, 'Tech', 'A B'), 'The group could not be stored - the browser\'s storage is full or unavailable.');
    assert.equal(window.location.hash, '#page=groups');
    assert.deepEqual(loadGroups(window), [testCustomGroup]);
});


//
// Group page
//


test('groupPage', async () => {
    // A built-in group - it can't be changed
    const window = createWindow('#page=group&group=Wide');
    await main(window);
    assert.equal(window.document.title, 'Wide');
    assert.deepEqual([...window.document.querySelectorAll('#app > ul > li')].map((item) => item.textContent), [
        'Stocks: 8',
        'Type: Built-in',
        'Stocks without prices: XYZ'
    ]);
    assert.deepEqual(pageLinks(window).slice(0, 7), [
        ['Back', '#page=groups'],
        ['Runs', '#'],
        ['New Run', '#page=new'],
        ['Stocks', '#page=stocks'],
        ['Groups', '#page=groups'],
        ['About', 'https://github.com/craigahobbs/markowitz#readme'],
        ['New Run', '#page=new&group=Wide']
    ]);
    assert.deepEqual([...window.document.querySelectorAll('button')].map((button) => button.textContent), []);
    assert.deepEqual(
        [...window.document.querySelectorAll('h2')].map((heading) => heading.textContent),
        ['Stock Symbols', '7 Stocks with Prices']
    );
    assert.equal(pageText(window).includes('A B C D GAP NEW OLD XYZ'), true);
    assert.equal(window.document.getElementById('markowitz-group-symbols'), null);
    assert.deepEqual(tablesText(window)[0].map(([symbol]) => symbol), ['Stock', 'A', 'B', 'C', 'D', 'GAP', 'NEW', 'OLD']);
});


test('groupPage, every stock has prices', async () => {
    const window = createWindow('#page=group&group=Test');
    await main(window);
    assert.deepEqual(
        [...window.document.querySelectorAll('#app > ul > li')].map((item) => item.textContent),
        ['Stocks: 4', 'Type: Built-in']
    );
});


test('groupPage, custom group', async () => {
    const window = createWindow('#page=group&group=Pair');
    saveGroups(window, [testCustomGroup, {'name': 'Other', 'symbols': ['B']}]);
    await main(window);
    assert.deepEqual([...window.document.querySelectorAll('#app > ul > li')].map((item) => item.textContent), [
        'Stocks: 2',
        'Type: Custom',
        'Stocks without prices: XYZ'
    ]);
    assert.deepEqual([...window.document.querySelectorAll('button')].map((button) => button.textContent), ['Delete', 'Save']);
    assert.equal(window.document.getElementById('markowitz-group-symbols').value, 'A XYZ');
    assert.equal(window.document.querySelectorAll('h2')[1].textContent, '1 Stock with Prices');

    // Save the group's stock symbols
    setInput(window, 'markowitz-group-symbols', 'c, b a', false);
    clickButton(window, 'Save');
    assert.equal(pageMessage(window), 'Saved the group.');
    assert.equal(window.document.getElementById('markowitz-group-symbols').value, 'A B C');
    assert.deepEqual(tablesText(window)[0].map(([symbol]) => symbol), ['Stock', 'A', 'B', 'C']);
    assert.deepEqual(loadGroups(window), [{'name': 'Other', 'symbols': ['B']}, {'name': 'Pair', 'symbols': ['A', 'B', 'C']}]);

    // Invalid stock symbols
    setInput(window, 'markowitz-group-symbols', ' ', false);
    clickButton(window, 'Save');
    assert.equal(pageMessage(window), 'Enter one to one thousand stock symbols.');
    assert.equal(window.document.getElementById('markowitz-group-symbols').value, 'A B C');

    // Delete the group
    clickButton(window, 'Delete');
    assert.equal(window.location.hash, '#page=groups');
    assert.equal(window.document.title, 'Groups');
    assert.deepEqual(loadGroups(window), [{'name': 'Other', 'symbols': ['B']}]);
});


test('groupPage, custom group failures', async () => {
    const window = createWindow('#page=group&group=Pair');
    saveGroups(window, [testCustomGroup]);
    await main(window);
    failStorage(window);

    // The storage is full
    setInput(window, 'markowitz-group-symbols', 'A B C', false);
    clickButton(window, 'Save');
    assert.equal(pageMessage(window), 'The group could not be saved.');
    clickButton(window, 'Delete');
    assert.equal(pageMessage(window), 'The group could not be deleted.');
    assert.equal(window.location.hash, '#page=group&group=Pair');
    assert.deepEqual(loadGroups(window), [testCustomGroup]);
});


test('groupPage, unknown group', async () => {
    for (const hash of ['#page=group&group=Unknown', '#page=group']) {
        const window = createWindow(hash);
        await main(window);
        assert.equal(window.document.title, 'Group');
        assert.deepEqual(pageLinks(window)[0], ['Back', '#page=groups']);
        assert.equal(pageText(window).includes('Error: The group doesn\'t exist.'), true);
    }
});
