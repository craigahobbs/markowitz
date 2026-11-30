// The browser's storage - the runs (a local storage key for each) and the custom stock groups. Local storage may be
// unavailable (e.g. private browsing) or full, so every access is guarded - a load returns nothing and a save returns
// false.

import {isRun, isValid} from './runs.js';
import {compareName} from './stocks.js';


// The local storage keys - a run's key is the prefix and its ID
const runKeyPrefix = 'markowitz:run:';
const groupsKey = 'markowitz:groups';


// Use the local storage - returns the function's result ("fn(storage)"), or the failure value if it fails
function useStorage(window, failure, fn) {
    try {
        return fn(window.localStorage);
    } catch {
        return failure;
    }
}


// Load a key's JSON value - null if it doesn't exist (or isn't JSON)
function loadValue(window, key) {
    return useStorage(window, null, (storage) => JSON.parse(storage.getItem(key)));
}


// Save a key's JSON value - returns false on failure
function saveValue(window, key, value) {
    return useStorage(window, false, (storage) => {
        storage.setItem(key, JSON.stringify(value));
        return true;
    });
}


// Load the runs, most recent first - a value that isn't a run is ignored
export function loadRuns(window) {
    const keys = useStorage(window, [], (storage) => Array.from({'length': storage.length}, (_value, ixKey) => storage.key(ixKey)));
    return keys.filter((key) => key.startsWith(runKeyPrefix)).map((key) => loadValue(window, key)).filter(isRun).
        sort((runA, runB) => Date.parse(runB.created) - Date.parse(runA.created));
}


// Load a run - null if it doesn't exist
export function loadRun(window, id) {
    const run = loadValue(window, runKeyPrefix + id);
    return isRun(run) ? run : null;
}


// Save a run - returns false on failure
export function saveRun(window, run) {
    return saveValue(window, runKeyPrefix + run.id, run);
}


// Delete a run - returns false on failure
export function deleteRun(window, id) {
    return useStorage(window, false, (storage) => {
        storage.removeItem(runKeyPrefix + id);
        return true;
    });
}


// Load the custom stock groups ({"name", "symbols"}), in name order
export function loadGroups(window) {
    const groups = loadValue(window, groupsKey);
    return isValid(groups, [{'name': 'string', 'symbols': ['string']}]) ? groups.sort(compareName) : [];
}


// Save the custom stock groups - returns false on failure
export function saveGroups(window, groups) {
    return saveValue(window, groupsKey, groups);
}


// Create a new run's ID
export function newID() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
