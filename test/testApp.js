import {clickButton, createWindow, pageText, setInput, settle, testRun} from './helpers.js';
import {strict as assert} from 'node:assert';
import {main} from '../lib/app.js';
import {saveRun} from '../lib/store.js';
import test from 'node:test';


// Count a window's scrolls to the top - one for each rendered location
function countScrolls(window) {
    const scrolls = [];
    window.scrollTo = (...position) => {
        scrolls.push(position);
    };
    return scrolls;
}


test('main', async () => {
    const window = createWindow('');
    const scrolls = countScrolls(window);
    assert.equal(window.document.querySelector('#app > p').textContent, 'Loading...');
    const app = await main(window);
    assert.equal(app.window, window);
    assert.equal(app.hash, '');
    assert.equal(app.worker, null);
    assert.equal(app.data.stocks.size, 7);
    assert.equal(window.document.title, 'Markowitz');
    assert.equal(window.document.querySelector('h1').textContent, 'Markowitz');
    assert.equal(pageText(window).includes('There are no runs.'), true);
    assert.equal(window.document.querySelector('nav .note').textContent, 'Prices from 2020-01 through 2023-04 - updated 2026-10-10');
    assert.deepEqual(scrolls, [[0, 0]]);
});


test('main, pages', async () => {
    const titles = {};
    for (const hash of ['#page=runs', '#page=run&id=r1', '#page=new', '#page=stocks', '#page=stock&symbol=A', '#page=groups',
        '#page=group&group=Test', '#page=unknown']) {
        const window = createWindow(hash);
        saveRun(window, testRun);
        await main(window);
        titles[hash] = window.document.title;
    }
    assert.deepEqual(titles, {
        '#page=runs': 'Markowitz',
        '#page=run&id=r1': 'Blue <Chips>',
        '#page=new': 'New Run',
        '#page=stocks': 'Stocks',
        '#page=stock&symbol=A': 'A',
        '#page=groups': 'Groups',
        '#page=group&group=Test': 'Test',
        '#page=unknown': 'Markowitz'
    });
});


test('main, no stock data', async () => {
    // The runs don't need the stock data
    const window = createWindow('#page=run&id=r1');
    window.fetch = () => Promise.reject(new Error('Offline'));
    saveRun(window, testRun);
    const app = await main(window);
    assert.equal(app.data, null);
    assert.equal(window.document.title, 'Blue <Chips>');
    assert.equal(window.document.querySelector('nav').innerHTML.endsWith('<a href="#page=groups">Groups</a></span>'), true);

    // The other pages do
    window.location.hash = '#page=stocks';
    await settle();
    assert.equal(window.document.title, 'Markowitz');
    assert.equal(pageText(window).includes('Error: The stock data could not be loaded - reload the page to try again.'), true);
});


test('main, location change', async () => {
    const window = createWindow('');
    const scrolls = countScrolls(window);
    await main(window);
    assert.equal(scrolls.length, 1);

    // The location changes (e.g. a link's click) - its page is rendered
    window.location.hash = '#page=stocks';
    await settle();
    assert.equal(window.document.title, 'Stocks');
    assert.equal(scrolls.length, 2);

    // The application goes to a page - it's rendered once
    window.location.hash = '#page=groups';
    await settle();
    assert.equal(scrolls.length, 3);
    setInput(window, 'markowitz-group-name', 'Pair', false);
    setInput(window, 'markowitz-group-symbols', 'A B', false);
    clickButton(window, 'Create Group');
    assert.equal(window.location.hash, '#page=group&group=Pair');
    assert.equal(window.document.title, 'Pair');
    assert.equal(scrolls.length, 4);
    await settle();
    assert.equal(scrolls.length, 4);
});


test('main, location change stops a running run', async () => {
    const window = createWindow('#page=new&group=Test');
    const app = await main(window);
    clickButton(window, 'Start Run');
    const [worker] = window.workers;
    assert.equal(app.worker, worker);
    assert.equal(worker.terminated, false);

    // The location changes
    window.location.hash = '#page=stocks';
    await settle();
    assert.equal(window.document.title, 'Stocks');
    assert.equal(app.worker, null);
    assert.equal(worker.terminated, true);
});
