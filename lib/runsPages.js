// The runs and run pages

import {
    argsURL, datetimeText, errorMessage, navigate, percentText, periodText, plural, renderPage, saveFile, stockLink, targetsText
} from './common.js';
import {button, buttonLink, html, link, table, text} from './dom.js';
import {deleteRun, loadRun, loadRuns, saveRun} from './store.js';
import {lineChart, linearAxis} from './chart.js';
import {parseRunsFile, runsFileText} from './runs.js';


// The "Load Runs" file input's ID
const loadInputID = 'markowitz-load';

// The file name of every run saved to disk
const runsFileName = 'markowitz-runs.json';


//
// Runs page
//


export function runsPage(app, _args, message) {
    const runs = loadRuns(app.window);
    const {document} = app.window;
    renderPage(app, 'Markowitz', null, message, [
        // The runs file controls
        html('p', null, [
            button('Load Runs', () => {
                document.getElementById(loadInputID).click();
            }),
            {
                'html': 'input',
                'attr': {'id': loadInputID, 'type': 'file', 'accept': '.json,application/json', 'multiple': '', 'hidden': ''},
                'on': {'change': (event) => onLoadRuns(app, event.target.files)}
            },
            runs.length ? [text(' '), button('Save All Runs', () => saveFile(app, runsFileName, runsFileText(runs)))] : null
        ]),

        // The runs table
        runs.length
            ? table(
                [
                    {'name': 'Run'},
                    {'name': 'Created'},
                    {'name': 'Stocks', 'align': 'right'},
                    {'name': 'Group'},
                    {'name': 'Analysis Period'},
                    {'name': 'Targets'}
                ],
                runs.map((run) => [
                    link(run.name, argsURL({'page': 'run', 'id': run.id})),
                    datetimeText(run.created),
                    String(run.symbols.length),
                    run.group,
                    periodText(run),
                    targetsText(run.targets)
                ])
            )
            : html('p', null, [text('There are no runs. '), link('Start a run', argsURL({'page': 'new'})), text('.')]),
        html('p', {'class': 'note'}, text(
            'Runs are stored in this browser. Save runs to disk to keep them, or to load them in another browser.'
        ))
    ]);
}


// Load runs files' runs - a loaded run replaces the run with its ID
export async function onLoadRuns(app, files) {
    let count = 0;
    const messages = [];
    for (const file of files) {
        const runs = await file.text().then(parseRunsFile, () => null);
        if (runs === null) {
            messages.push(`"${file.name}" isn't a runs file.`);
        } else if (!runs.every((run) => saveRun(app.window, run))) {
            messages.push(`The runs of "${file.name}" could not be stored - the browser's storage is full or unavailable.`);
        } else {
            count += runs.length;
        }
    }
    navigate(app, {}, [`Loaded ${plural(count, 'run')}.`, ...messages].join(' '));
}


//
// Run page
//


export function runPage(app, args, message) {
    const run = loadRun(app.window, args.id);
    if (run === null) {
        renderPage(app, 'Run', {}, message, errorMessage('The run doesn\'t exist in this browser.'));
        return;
    }
    const {symbols, portfolios} = run;
    const solved = portfolios.filter((portfolio) => portfolio.solved);
    const right = 'right';

    // The excluded stocks - the stocks excluded from the run, and the stocks deleted from each portfolio, in stock order
    // (a stock's run exclusion first, then its portfolio deletions, in portfolio order)
    const excluded = [
        ...run.excluded.map(({symbol, reason}) => [symbol, 'Run', reason]),
        ...portfolios.flatMap((portfolio) => portfolio.deleted.map((symbol, ixDeleted) => [
            symbol,
            `${percentText(portfolio.target)} portfolio`,
            `Negative allocation (${percentText(100 * portfolio.deletedWeights[ixDeleted])})`
        ]))
    ].map((row, ixRow) => [row, ixRow]).sort(([rowA, ixRowA], [rowB, ixRowB]) => (
        rowA[0] < rowB[0] ? -1 : Number(rowA[0] > rowB[0]) || ixRowA - ixRowB
    )).map(([row]) => row);

    renderPage(app, run.name, {}, message, [
        // The run's parameters and actions
        html('ul', null, [
            html('li', null, [html('b', null, text('Group:')), text(' '), link(run.group, argsURL({'page': 'group', 'group': run.group}))]),
            html('li', null, [html('b', null, text('Stocks:')), text(` ${symbols.join(', ')}`)]),
            html('li', null, [html('b', null, text('Analysis period:')), text(` ${periodText(run)}`)]),
            html('li', null, [html('b', null, text('Projection:')), text(` ${plural(run.horizon, 'month')}`)]),
            html('li', null, [html('b', null, text('Created:')), text(` ${datetimeText(run.created)}`)])
        ]),
        html('p', null, [
            buttonLink('Run Again', argsURL({'page': 'new', 'id': run.id})),
            text(' '),
            button('Save', () => saveFile(app, `${run.name.replace(/[^\w.-]+/gu, '_')}.json`, runsFileText([run]))),
            text(' '),
            button('Delete', () => onDeleteRun(app, args))
        ]),

        // The portfolios table
        html('h2', null, text('Portfolios')),
        html('p', null, text(
            'The minimum-risk portfolio for each target return. Stocks with negative allocations are deleted from the ' +
            'portfolio, one at a time, most negative first (see "Excluded Stocks", below). Returns are annualized. Risk is ' +
            'the standard deviation of the portfolio\'s monthly returns about their trend.'
        )),
        table(
            [
                {'name': 'Target Return', 'align': right},
                {'name': 'Realized Return', 'align': right},
                {'name': 'Risk', 'align': right},
                {'name': 'Stocks', 'align': right},
                {'name': 'Deleted', 'align': right}
            ],
            portfolios.map((portfolio) => [
                percentText(portfolio.target),
                'realizedReturn' in portfolio ? percentText(portfolio.realizedReturn) : '',
                portfolio.solved ? percentText(Math.sqrt(portfolio.variance)) : 'No solution',
                String(portfolio.allocations.length),
                String(portfolio.deleted.length)
            ])
        ),

        // The efficient frontier chart
        solved.length >= 2 ? [
            html('h2', null, text('Efficient Frontier')),
            lineChart(
                solved.map((portfolio) => [portfolio.target, Math.sqrt(portfolio.variance)]),
                linearAxis('Target Return (%)', solved.map((portfolio) => portfolio.target)),
                linearAxis('Risk (%)', solved.map((portfolio) => Math.sqrt(portfolio.variance)))
            )
        ] : null,

        // The allocations table - a column for each portfolio
        html('h2', null, text('Allocations')),
        html('p', null, text('The percent of each target return\'s portfolio to invest in each stock.')),
        table(
            [{'name': 'Stock'}, ...portfolios.map((portfolio) => ({'name': percentText(portfolio.target), 'align': right}))],
            symbols.map((symbol) => [
                stockLink(symbol),
                ...portfolios.map((portfolio) => {
                    const allocation = portfolio.allocations.find((item) => item.symbol === symbol);
                    return allocation ? percentText(100 * allocation.weight) : '';
                })
            ])
        ),

        // The stocks table
        html('h2', null, text('Stocks')),
        html('p', null, text(
            'Each stock\'s monthly returns are fit to a trend line. The projected return is the trend\'s return at the ' +
            'end of the projection, and the risk is the standard deviation of the monthly returns about the trend.'
        )),
        table(
            [
                {'name': 'Stock'},
                {'name': 'Projected Return', 'align': right},
                {'name': 'Realized Return', 'align': right},
                {'name': 'Risk', 'align': right}
            ],
            run.stocks.map((stock) => [
                stockLink(stock.symbol),
                percentText(stock.expectedReturn),
                'realizedReturn' in stock ? percentText(stock.realizedReturn) : '',
                percentText(Math.sqrt(stock.variance))
            ])
        ),

        // The excluded stocks table
        excluded.length ? [
            html('h2', null, text('Excluded Stocks')),
            html('p', null, text(
                'The stocks excluded from the run - stocks without a price for every month of the analysis period - and the ' +
                'stocks deleted from each portfolio for a negative allocation, sorted by stock.'
            )),
            table(
                [{'name': 'Stock'}, {'name': 'Excluded From'}, {'name': 'Reason'}],
                excluded.map(([symbol, excludedFrom, reason]) => [stockLink(symbol), excludedFrom, reason])
            )
        ] : null
    ]);
}


// Delete a run
function onDeleteRun(app, args) {
    if (!deleteRun(app.window, args.id)) {
        runPage(app, args, 'The run could not be deleted.');
        return;
    }
    navigate(app, {}, null);
}
