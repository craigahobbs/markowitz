// The runs and run pages

import {
    argsURL, datetimeText, errorMessage, navigate, percentText, periodText, plural, renderPage, saveFile, stockLink, summaryList,
    targetText
} from './common.js';
import {button, buttonLink, html, link, rightColumns, table, text} from './dom.js';
import {deleteRun, loadRun, loadRuns, saveRun} from './store.js';
import {lineChart, linearAxis} from './chart.js';
import {parseRunsFile, runsFileText} from './runs.js';
import {compareText} from './stocks.js';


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
            html(
                'input',
                {'id': loadInputID, 'type': 'file', 'accept': '.json,application/json', 'multiple': '', 'hidden': ''},
                null,
                {'change': (event) => onLoadRuns(app, event.target.files)}
            ),
            runs.length ? [text(' '), button('Save All Runs', () => saveFile(app, runsFileName, runsFileText(runs)))] : null
        ]),

        // The runs table
        runs.length
            ? table(
                ['Run', 'Created', 'Stocks', 'Group', 'Analysis Period', 'Targets'],
                runs.map((run) => [
                    link(run.name, argsURL({'page': 'run', 'id': run.id})),
                    datetimeText(run.created),
                    String(run.symbols.length),
                    run.group,
                    periodText(run),
                    run.targets.map(targetText).join(', ')
                ]),
                {'Stocks': 'right', 'Targets': 'wrap'}
            )
            : html('p', null, [text('There are no runs. '), link('Start a run', argsURL({'page': 'new'})), text('.')]),
        html('p', {'class': 'note'}, text(
            'Runs are stored in this browser. Save runs to disk to keep them, or to load them in another browser.'
        ))
    ]);
}


// Load runs files' runs - a loaded run replaces the run with its ID
async function onLoadRuns(app, files) {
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
    const portfolioFields = ['Target Return', 'Realized Return', 'Risk', 'Stocks', 'Deleted'];
    const allocationFields = portfolios.map((portfolio) => targetText(portfolio.target));
    const stockFields = ['Projected Return', 'Realized Return', 'Risk'];

    // The excluded stocks - the stocks excluded from the run, and the stocks deleted from each portfolio, in stock order
    // (the sort is stable - a stock's run exclusion is first, then its portfolio deletions, in portfolio order)
    const excluded = [
        ...run.excluded.map(({symbol, reason}) => [symbol, 'Run', reason]),
        ...portfolios.flatMap((portfolio) => portfolio.deleted.map((symbol, ixDeleted) => [
            symbol,
            `${targetText(portfolio.target)} portfolio`,
            `Negative allocation (${percentText(100 * portfolio.deletedWeights[ixDeleted])})`
        ]))
    ].sort(([symbolA], [symbolB]) => compareText(symbolA, symbolB));

    renderPage(app, run.name, {}, message, [
        // The run's parameters and actions
        summaryList([
            ['Group', link(run.group, argsURL({'page': 'group', 'group': run.group}))],
            ['Stocks', symbols.join(', ')],
            ['Analysis period', periodText(run)],
            ['Projection', plural(run.horizon, 'month')],
            ['Created', datetimeText(run.created)]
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
            portfolioFields,
            portfolios.map((portfolio) => [
                targetText(portfolio.target),
                'realizedReturn' in portfolio ? percentText(portfolio.realizedReturn) : '',
                portfolio.solved ? percentText(Math.sqrt(portfolio.variance)) : 'No solution',
                String(portfolio.allocations.length),
                String(portfolio.deleted.length)
            ]),
            rightColumns(portfolioFields)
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
            ['Stock', ...allocationFields],
            symbols.map((symbol) => [
                stockLink(symbol),
                ...portfolios.map((portfolio) => {
                    const allocation = portfolio.allocations.find((item) => item.symbol === symbol);
                    return allocation ? percentText(100 * allocation.weight) : '';
                })
            ]),
            rightColumns(allocationFields)
        ),

        // The stocks table
        html('h2', null, text('Stocks')),
        html('p', null, text(
            'Each stock\'s monthly returns are fit to a trend line. The projected return is the trend\'s return at the ' +
            'end of the projection, and the risk is the standard deviation of the monthly returns about the trend.'
        )),
        table(
            ['Stock', ...stockFields],
            run.stocks.map((stock) => [
                stockLink(stock.symbol),
                percentText(stock.expectedReturn),
                'realizedReturn' in stock ? percentText(stock.realizedReturn) : '',
                percentText(Math.sqrt(stock.variance))
            ]),
            rightColumns(stockFields)
        ),

        // The excluded stocks table
        excluded.length ? [
            html('h2', null, text('Excluded Stocks')),
            html('p', null, text(
                'The stocks excluded from the run - stocks without a price for every month of the analysis period - and the ' +
                'stocks deleted from each portfolio for a negative allocation, sorted by stock.'
            )),
            table(
                ['Stock', 'Excluded From', 'Reason'],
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
