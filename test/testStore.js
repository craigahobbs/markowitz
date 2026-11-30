import {createWindow, testRun} from './helpers.js';
import {deleteRun, loadGroups, loadRun, loadRuns, newID, saveGroups, saveRun} from '../lib/store.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// A window without local storage (e.g. private browsing)
const noStorageWindow = {
    get 'localStorage'() {
        throw new Error('The operation is insecure.');
    }
};


test('runs', () => {
    const window = createWindow('');
    assert.deepEqual(loadRuns(window), []);
    assert.equal(loadRun(window, 'r1'), null);

    // Save runs - they're loaded most recent first
    const run2 = {...testRun, 'id': 'r2', 'created': new Date(Date.parse(testRun.created) + 1000).toISOString()};
    assert.equal(saveRun(window, testRun), true);
    assert.equal(saveRun(window, run2), true);
    assert.deepEqual(loadRuns(window), [run2, testRun]);
    assert.deepEqual(loadRun(window, 'r1'), testRun);
    assert.deepEqual(loadRun(window, 'r2'), run2);
    assert.equal(loadRun(window, 'r3'), null);

    // Other keys, and values that aren't runs, are ignored
    window.localStorage.setItem('other', '{}');
    window.localStorage.setItem('markowitz:run:r3', 'not JSON');
    window.localStorage.setItem('markowitz:run:r4', '{"id": "r4"}');
    assert.deepEqual(loadRuns(window), [run2, testRun]);

    // Delete a run
    assert.equal(deleteRun(window, 'r2'), true);
    assert.deepEqual(loadRuns(window), [testRun]);
});


test('runs, no storage', () => {
    assert.deepEqual(loadRuns(noStorageWindow), []);
    assert.equal(loadRun(noStorageWindow, 'r1'), null);
    assert.equal(saveRun(noStorageWindow, testRun), false);
    assert.equal(deleteRun(noStorageWindow, 'r1'), false);
});


test('groups', () => {
    const window = createWindow('');
    assert.deepEqual(loadGroups(window), []);

    // Save groups - they're loaded in name order
    const groups = [{'name': 'Tech', 'symbols': ['AAPL', 'MSFT']}, {'name': 'Banks', 'symbols': ['JPM']}];
    assert.equal(saveGroups(window, groups), true);
    assert.deepEqual(loadGroups(window), [groups[1], groups[0]]);

    // A value that isn't groups is ignored
    window.localStorage.setItem('markowitz:groups', '[{"name": "Tech"}]');
    assert.deepEqual(loadGroups(window), []);
    window.localStorage.setItem('markowitz:groups', 'not JSON');
    assert.deepEqual(loadGroups(window), []);
});


test('groups, no storage', () => {
    assert.deepEqual(loadGroups(noStorageWindow), []);
    assert.equal(saveGroups(noStorageWindow, []), false);
});


test('newID', () => {
    const id = newID();
    assert.match(id, /^[0-9a-z]{9,}$/u);
    assert.notEqual(newID(), id);
});
