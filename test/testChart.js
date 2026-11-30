import {lineChart, linearAxis, logAxis, monthAxis} from '../lib/chart.js';
import {JSDOM} from 'jsdom';
import {strict as assert} from 'node:assert';
import {monthIndex} from '../lib/stocks.js';
import {renderElements} from '../lib/dom.js';
import test from 'node:test';


test('linearAxis', () => {
    // Ticks of 1, 2, 5, and 10
    assert.deepEqual(linearAxis('Risk', [1, 5.5, 3]), {
        'label': 'Risk',
        'min': 1,
        'max': 6,
        'ticks': [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']],
        'log': false
    });
    assert.deepEqual(linearAxis('Risk', [2.5, 9]).ticks.map(([, label]) => label), ['2', '4', '6', '8', '10']);
    assert.deepEqual(linearAxis('Risk', [6.17, 19.56]).ticks.map(([, label]) => label), ['5', '10', '15', '20']);
    assert.deepEqual(linearAxis('Risk', [0, 30]).ticks.map(([, label]) => label), ['0', '10', '20', '30']);

    // Fractional and negative ticks - without floating point error
    assert.deepEqual(linearAxis('Risk', [-0.1, 0.3]).ticks, [[-0.1, '-0.1'], [0, '0'], [0.1, '0.1'], [0.2, '0.2'], [0.3, '0.3']]);
});


test('linearAxis, one value', () => {
    const axis = linearAxis('Risk', [3, 3]);
    assert.equal(axis.min, 2);
    assert.equal(axis.max, 4);
    assert.deepEqual(axis.ticks.map(([, label]) => label), ['2', '2.5', '3', '3.5', '4']);
});


test('logAxis', () => {
    // A great extent - the ticks are the powers of ten
    assert.deepEqual(logAxis('Price', [0.03, 150, 3]), {
        'label': 'Price',
        'min': 0.02,
        'max': 200,
        'ticks': [[0.1, '0.1'], [1, '1'], [10, '10'], [100, '100']],
        'log': true
    });

    // A lesser extent - the ticks are the multiples of 1, 2, and 5
    assert.deepEqual(logAxis('Price', [15, 80]), {
        'label': 'Price',
        'min': 10,
        'max': 100,
        'ticks': [[10, '10'], [20, '20'], [50, '50'], [100, '100']],
        'log': true
    });
    assert.deepEqual(logAxis('Price', [0.5, 8]).ticks.map(([, label]) => label), ['0.5', '1', '2', '5', '10']);
    assert.deepEqual(logAxis('Price', [0.07, 4.5]).ticks.map(([, label]) => label), ['0.05', '0.1', '0.2', '0.5', '1', '2', '5']);
    assert.deepEqual(logAxis('Price', [0.07, 16]).ticks.map(([, label]) => label), ['0.1', '1', '10']);

    // One value
    assert.deepEqual(logAxis('Price', [10]).ticks.map(([, label]) => label), ['10', '20']);
    assert.deepEqual(logAxis('Price', [50, 50]).ticks.map(([, label]) => label), ['50', '100']);
    assert.deepEqual(logAxis('Price', [1000]).ticks.map(([, label]) => label), ['1000', '2000']);
});


test('monthAxis', () => {
    // Months
    assert.deepEqual(monthAxis('Month', [monthIndex('2023-01'), monthIndex('2023-02'), monthIndex('2023-04')]), {
        'label': 'Month',
        'min': monthIndex('2023-01'),
        'max': monthIndex('2023-04'),
        'ticks': [
            [monthIndex('2023-01'), '2023-01'],
            [monthIndex('2023-02'), '2023-02'],
            [monthIndex('2023-03'), '2023-03'],
            [monthIndex('2023-04'), '2023-04']
        ],
        'log': false
    });
    assert.deepEqual(
        monthAxis('Month', [monthIndex('2020-02'), monthIndex('2023-04')]).ticks.map(([, label]) => label),
        ['2020-07', '2021-01', '2021-07', '2022-01', '2022-07', '2023-01']
    );

    // Years
    assert.deepEqual(
        monthAxis('Month', [monthIndex('2016-03'), monthIndex('2026-10')]).ticks,
        [2018, 2020, 2022, 2024, 2026].map((year) => [year * 12, String(year)])
    );
    assert.deepEqual(
        monthAxis('Month', [monthIndex('1962-01'), monthIndex('2026-10')]).ticks.map(([, label]) => label),
        ['1970', '1980', '1990', '2000', '2010', '2020']
    );

    // One month
    const axis = monthAxis('Month', [monthIndex('2023-01')]);
    assert.equal(axis.max, axis.min + 1);
    assert.deepEqual(axis.ticks.map(([, label]) => label), ['2023-01', '2023-02']);
});


// Render a line chart - returns its SVG element
function renderChart(points, xAxis, yAxis) {
    const {document} = new JSDOM('<div id="root"></div>').window;
    renderElements(document.getElementById('root'), lineChart(points, xAxis, yAxis));
    return document.querySelector('svg');
}


test('lineChart', () => {
    const points = [[0, 1], [5, 3], [10, 2]];
    const chart = renderChart(points, linearAxis('Target Return (%)', [0, 10]), linearAxis('Risk (%)', [1, 3]));
    assert.equal(chart.getAttribute('viewBox'), '0 0 800 400');
    assert.equal(chart.getAttribute('class'), 'chart');

    // The line and its markers - the points are within the plot, and the risk increases up
    assert.equal(chart.querySelector('path.line').getAttribute('d'), 'M70.0,350.0 L425.0,20.0 L780.0,185.0');
    assert.deepEqual(
        [...chart.querySelectorAll('circle.marker')].map((marker) => [marker.getAttribute('cx'), marker.getAttribute('cy')]),
        [['70.0', '350.0'], ['425.0', '20.0'], ['780.0', '185.0']]
    );

    // The grid lines, the tick labels, and the axis labels
    assert.equal(chart.querySelectorAll('line.grid').length, 6 + 5);
    assert.deepEqual(
        [...chart.querySelectorAll('text.tick')].map((tick) => tick.textContent),
        ['0', '2', '4', '6', '8', '10', '1', '1.5', '2', '2.5', '3']
    );
    assert.deepEqual([...chart.querySelectorAll('text.label')].map((label) => label.textContent), ['Target Return (%)', 'Risk (%)']);
});


test('lineChart, log', () => {
    // Many points - no markers
    const points = Array.from({'length': 41}, (_value, ixPoint) => [monthIndex('2020-01') + ixPoint, 10 ** (ixPoint / 20)]);
    const chart = renderChart(
        points, monthAxis('Month', points.map(([index]) => index)), logAxis('Price', points.map(([, price]) => price))
    );
    assert.equal(chart.querySelectorAll('circle.marker').length, 0);

    // The prices' positions are logarithmic - 1, 10, and 100 are evenly spaced
    const positions = chart.querySelector('path.line').getAttribute('d').slice(1).split(' L').map((position) => position.split(','));
    assert.equal(positions.length, 41);
    assert.deepEqual([positions[0], positions[20], positions[40]], [['70.0', '350.0'], ['425.0', '185.0'], ['780.0', '20.0']]);
    assert.deepEqual(
        [...chart.querySelectorAll('text.tick')].slice(-7).map((tick) => tick.textContent),
        ['1', '2', '5', '10', '20', '50', '100']
    );
});
