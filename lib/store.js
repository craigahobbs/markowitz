// The browser's storage - the runs (a local storage key for each) and the custom stock groups. Local storage may be
// unavailable (e.g. private browsing) or full, so every access is guarded - a load returns nothing and a save returns
// false.

import {isRun, isValid} from './runs.js';
import {compareName} from './stocks.js';


// The local storage keys - a run's key is the prefix and its ID
const runKeyPrefix = 'markowitz:run:';
const groupsKey = 'markowitz:groups';


// Load the runs, most recent first - a value that isn't a run is ignored
export function loadRuns(window) {
    const runs = [];
    try {
        const storage = window.localStorage;
        for (let ixKey = 0; ixKey < storage.length; ixKey++) {
            const key = storage.key(ixKey);
            if (key.startsWith(runKeyPrefix)) {
                const run = parseJSON(storage.getItem(key));
                if (isRun(run)) {
                    runs.push(run);
                }
            }
        }
    } catch {
        // Local storage is unavailable
    }
    return runs.sort((runA, runB) => Date.parse(runB.created) - Date.parse(runA.created));
}


// Load a run - null if it doesn't exist
export function loadRun(window, id) {
    return loadRuns(window).find((run) => run.id === id) ?? null;
}


// Save a run - returns false on failure
export function saveRun(window, run) {
    try {
        window.localStorage.setItem(runKeyPrefix + run.id, JSON.stringify(run));
        return true;
    } catch {
        return false;
    }
}


// Delete a run - returns false on failure
export function deleteRun(window, id) {
    try {
        window.localStorage.removeItem(runKeyPrefix + id);
        return true;
    } catch {
        return false;
    }
}


// Load the custom stock groups ({"name", "symbols"}), in name order
export function loadGroups(window) {
    try {
        const groups = parseJSON(window.localStorage.getItem(groupsKey));
        return isValid(groups, [{'name': 'string', 'symbols': ['string']}]) ? groups.sort(compareName) : [];
    } catch {
        return [];
    }
}


// Save the custom stock groups - returns false on failure
export function saveGroups(window, groups) {
    try {
        window.localStorage.setItem(groupsKey, JSON.stringify(groups));
        return true;
    } catch {
        return false;
    }
}


// Parse JSON text - null if it's invalid
function parseJSON(text) {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}


// Create a new run's ID
export function newID() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
