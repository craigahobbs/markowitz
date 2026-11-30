// The new run page, and a running run's progress

import {allGroups, findGroup, groupStocks, inputValue, navigate, plural, renderPage, stocksTable, stopWorker} from './common.js';
import {button, html, text, textInput} from './dom.js';
import {
    createRun, runMinimumMonths, runMonthsExtra, runMonthsMax, runMonthsMin, runMonthsPerStock, runSelect, runStocksMax
} from './runs.js';
import {loadRun, newID, saveRun} from './store.js';
import {monthIndex, normalizeSymbols, parseList} from './stocks.js';


// The new run form's stock group select ID, and its text inputs' ID prefix
const groupInputID = 'markowitz-group';
const inputIDPrefix = 'markowitz-';

// The new run form's text fields - [name, label, input size, if true, a change updates the excluded stocks] - and
// default values
const formFields = [
    ['name', 'Name', 40, false],
    ['endMonth', 'End month of the analysis period, "YYYY-MM" (blank for the latest)', 10, true],
    ['months', 'Months in the analysis period', 5, true],
    ['horizon', 'Months in the projection', 5, false],
    ['targets', 'Target annual returns, in percent, separated by spaces or commas', 40, false],
    ['exclude', 'Excluded stocks, separated by spaces or commas - updated when the group, end month, or months change', 80, false]
];
const formDefault = {
    'name': '', 'group': '', 'endMonth': '', 'months': '36', 'horizon': '3', 'targets': '5, 10, 15, 20, 25', 'exclude': ''
};

// The text of what a run's analysis period needs, and of what's recommended
const needsText = `a run needs at least ${runMonthsExtra} more months than stocks`;
const recommendedText = `at least ${runMonthsPerStock} times as many months as stocks, for more reliable risk estimates`;


// The new run page - the handlers render it with the form
export function newRunPage(app, args, message, formArg = null) {
    const {stocks} = app.data;
    const groups = allGroups(app);

    // Start with the default form (and the group argument's months and excluded stocks), or a prior run's
    let form = formArg;
    if (form === null) {
        const run = loadRun(app.window, args.id);
        form = {...formDefault};
        if (run !== null) {
            Object.assign(form, {
                'name': run.name,
                'group': run.group,
                'endMonth': run.endMonth,
                'months': String(run.months),
                'horizon': String(run.horizon),
                'targets': run.targets.join(', '),
                'exclude': run.excluded.map((exclusion) => exclusion.symbol).join(' ')
            });
        } else if ('group' in args) {
            form.group = args.group;
            runFormUpdate(form, stocks, groups, true);
        }
    }

    // Back to the run (run again), the group, or the runs
    const back = 'id' in args ? {'page': 'run', 'id': args.id} : ('group' in args ? {'page': 'group', 'group': args.group} : {});

    // The selected stock group - none if it doesn't exist
    const group = findGroup(groups, form.group);
    const onPeriodChange = () => onFormChange(app, args, false);
    renderPage(app, 'New Run', back, null, [
        // The stock group, its stocks without prices, and its minimum analysis period
        html('p', null, [
            html('label', {'for': groupInputID}, text('Stock group')),
            html('br'),
            {
                'html': 'select',
                'attr': {'id': groupInputID},
                'elem': [
                    group === null ? html('option', {'value': '', 'selected': ''}, text('Select a stock group')) : null,
                    groups.map((item) => html(
                        'option',
                        {'value': item.name, 'selected': item === group ? '' : null},
                        text(`${item.name} (${plural(item.symbols.length, 'stock')})`)
                    ))
                ],
                'on': {'change': () => onFormChange(app, args, true)}
            }
        ]),
        group !== null ? groupNotes(app, group, monthIndex(form.endMonth.trim())) : null,

        // The run form - a change to the analysis period updates the excluded stocks
        formFields.map(([name, label, size, isPeriod]) => textInput(
            inputIDPrefix + name, label, form[name], size, isPeriod ? onPeriodChange : null
        )),

        // The message (e.g. from "Start Run"), and the Start Run button
        message !== null ? html('p', {'class': 'message'}, text(message)) : null,
        html('p', null, button('Start Run', () => onStartRun(app, args))),
        html('p', {'class': 'note'}, text(
            `Stocks without a price for every month of the analysis period are excluded from the run. A run needs at least ${
                runMonthsExtra} more months than stocks - at least ${runMonthsPerStock} times as many months as stocks are recommended.`
        )),

        // The selected group's stocks
        group !== null ? [html('h2', null, text(`${group.name} Stocks`)), stocksTable(groupStocks(app, group).stocks)] : null
    ]);
}


// The models of a stock group's notes - its stocks without prices, and its minimum, and recommended, analysis period
function groupNotes(app, group, endIndex) {
    const groupCount = group.symbols.length;
    const missingCount = groupStocks(app, group).missing.length;
    const {months, count, recommended, recommendedCount} = runMinimumMonths(group.symbols, app.data.stocks, endIndex);
    let note;
    if (months === null) {
        note = [
            html('b', null, text('Note:')),
            text(` This group can't be run - ${count} of its ${plural(groupCount, 'stock')} have prices for ${runMonthsMax} months ` +
                `(the most a run can have), and ${needsText}. Exclude at least ${count - runStocksMax(runMonthsMax)} more stocks ` +
                'to run it.')
        ];
    } else if (count < 2) {
        note = [html('b', null, text('Note:')), text(' Fewer than two of the group\'s stocks have prices.')];
    } else {
        note = [
            html('b', null, text('Minimum analysis period:')),
            text(` ${months} months - ${needsText}, and ${count} of the group's ${plural(groupCount, 'stock')} have prices for ${
                months} months.`)
        ];

        // The recommended analysis period, if it's longer
        if (recommended === null) {
            note.push(
                html('b', null, text(' Recommended:')),
                text(` exclude stocks - ${recommendedText}, and ${plural(recommendedCount, 'stock')} have prices for ${
                    runMonthsMax} months (the most a run can have).`)
            );
        } else if (recommended > months) {
            note.push(
                html('b', null, text(' Recommended:')),
                text(` ${recommended} months, with ${plural(recommendedCount, 'stock')} - ${recommendedText}.`)
            );
        }
    }
    return [
        missingCount ? html('p', null, [
            html('b', null, text('Warning:')),
            text(` ${missingCount} of the group's ${plural(groupCount, 'stock')} have no prices, and are excluded from its runs.`)
        ]) : null,
        html('p', null, note)
    ];
}


// Update a run form's excluded stocks (the group's stocks without a price for every month of the analysis period), in
// place. If "selected" is true (the group was selected), also set the months to the group's recommended months (the
// maximum, if there are none), and an empty name (or another group's name) to the group's name.
export function runFormUpdate(form, stocks, groups, selected) {
    const group = findGroup(groups, form.group);
    if (group === null) {
        return;
    }
    const endIndex = monthIndex(form.endMonth.trim());
    let months = Number(form.months);

    // The selected group's name and recommended months
    if (selected) {
        if (form.name.trim() === '' || findGroup(groups, form.name.trim()) !== null) {
            form.name = group.name;
        }
        months = runMinimumMonths(group.symbols, stocks, endIndex).recommended ?? runMonthsMax;
        form.months = String(months);
    }

    // Exclude the stocks without a price for every month of the analysis period
    if (Number.isInteger(months)) {
        form.exclude = runSelect(group.symbols, stocks, endIndex, months, []).excluded.map((exclusion) => exclusion.symbol).join(' ');
    }
}


// Read the run form's inputs
function runFormInputs(app) {
    return {
        'group': inputValue(app, groupInputID),
        ...Object.fromEntries(formFields.map(([name]) => [name, inputValue(app, inputIDPrefix + name)]))
    };
}


// The stock group (selected), or the analysis period, changed - update the excluded stocks (and, if selected, the
// name and months)
function onFormChange(app, args, selected) {
    const form = runFormInputs(app);
    runFormUpdate(form, app.data.stocks, allGroups(app), selected);
    newRunPage(app, args, null, form);
}


// Start a run
function onStartRun(app, args) {
    const form = runFormInputs(app);

    // Create the run request - if stocks not excluded don't have prices for the analysis period, add them to the
    // excluded stocks and start the run on the next click
    const {stocks} = app.data;
    const {request, error = null, missing = null} = runRequest(form, stocks, allGroups(app));
    if (missing !== null) {
        form.exclude = normalizeSymbols([...parseList(form.exclude), ...missing]).join(' ');
        newRunPage(app, args, `Updated the excluded stocks - ${missing.length} of the group's stocks don't have prices for the ` +
            'analysis period. Click "Start Run" again to start the run.', form);
        return;
    } else if (error !== null) {
        newRunPage(app, args, error, form);
        return;
    }

    // Create the run, and its analysis job
    const {run, job, 'error': runError = null} = createRun(request, stocks, newID(), new Date().toISOString());
    if (runError !== null) {
        newRunPage(app, args, runError, form);
        return;
    }

    // Start the analysis worker - it posts the run's stocks' statistics and then each of its portfolios
    const worker = new app.window.Worker(new URL('worker.js', import.meta.url), {'type': 'module'});
    app.worker = worker;
    worker.onerror = () => {
        stopWorker(app);
        newRunPage(app, args, 'The run failed.', form);
    };
    worker.onmessage = ({data}) => {
        if (data.type === 'stocks') {
            run.stocks = data.stocks;
        } else if (data.type === 'portfolio') {
            run.portfolios.push(data.portfolio);
            renderProgress(app, args, form, run);
        } else {
            // Done - save the run and go to its page
            stopWorker(app);
            if (saveRun(app.window, run)) {
                navigate(app, {'page': 'run', 'id': run.id}, null);
            } else {
                newRunPage(app, args, 'The run could not be stored - the browser\'s storage is full or unavailable. Save runs to ' +
                    'disk and delete them to make room.', form);
            }
        }
    };
    worker.postMessage(job);
    renderProgress(app, args, form, run);
}


// Render a running run's progress
function renderProgress(app, args, form, run) {
    const count = run.portfolios.length;
    const total = run.targets.length;
    renderPage(app, 'New Run', null, null, [
        html('p', null, [
            html('b', null, text(`Running "${run.name}"...`)),
            text(` Computed ${count} of ${plural(total, 'portfolio')}.`)
        ]),
        html('p', null, [
            html('progress', {'max': total, 'value': count}),
            text(' '),
            button('Stop', () => {
                stopWorker(app);
                newRunPage(app, args, 'Stopped the run.', form);
            })
        ])
    ]);
}


// Create a run request from the run form (see createRun) - returns {"request": request}, {"error": message}, or
// {"missing": symbols} if stocks not excluded don't have prices for the analysis period
export function runRequest(form, stocks, groups) {
    // Parse the form
    const group = findGroup(groups, form.group);
    if (group === null) {
        return {'error': 'Select a stock group.'};
    }
    const request = {
        'name': form.name.trim(),
        group,
        'exclude': normalizeSymbols(parseList(form.exclude)),
        'endIndex': monthIndex(form.endMonth.trim()),
        'months': Number(form.months),
        'horizon': Number(form.horizon),
        'targets': parseList(form.targets).map(Number)
    };
    const {name, exclude, endIndex, months, horizon, targets} = request;

    // Validate the request
    const invalid = [
        ['name', name.length >= 1 && name.length <= 100],
        ['months', Number.isInteger(months) && months >= runMonthsMin && months <= runMonthsMax],
        ['horizon', Number.isInteger(horizon) && horizon >= 1 && horizon <= 12],
        ['targets', targets.length >= 1 && targets.length <= 30 && targets.every((target) => target > -100 && target <= 1000)]
    ].find(([, valid]) => !valid);
    if (invalid) {
        return {'error': `Invalid "${formFields.find(([fieldName]) => fieldName === invalid[0])[1]}" value.`};
    }
    if (endIndex === null && form.endMonth.trim() !== '') {
        return {'error': `Invalid end month "${form.endMonth.trim()}" - use "YYYY-MM".`};
    }

    // Check the run's stocks - the stocks not excluded must have prices for the analysis period
    const selection = runSelect(group.symbols, stocks, endIndex, months, exclude);
    const missing = selection.excluded.filter((exclusion) => !exclude.includes(exclusion.symbol)).map((exclusion) => exclusion.symbol);
    return missing.length ? {missing} : {request};
}
