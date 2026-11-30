// Line charts - a chart's axis is {"label", "min", "max", "ticks", "log"}, where the ticks are [value, label] and the
// scale is logarithmic if "log" is true

import {svg, text} from './dom.js';
import {monthString} from './stocks.js';


// The chart's size and margins - its SVG's coordinates, scaled to the page
const chartWidth = 800;
const chartHeight = 400;
const marginLeft = 70;
const marginRight = 20;
const marginTop = 20;
const marginBottom = 50;

// The most points drawn with markers
const markerPointsMax = 40;

// A month axis's tick steps, in months - the smallest with no more than the most ticks is used
const monthTickSteps = [1, 2, 3, 6, 12, 24, 60, 120, 240, 600, 1200];
const monthTicksMax = 10;


// The greatest ratio of a logarithmic axis's extent whose ticks are multiples of 1, 2, and 5 - a greater extent's are
// the powers of ten
const logTicksRatioMax = 100;

// The fraction of a linear axis's tick step within which a value is at a tick
const tickEpsilon = 1e-9;


// Format a tick value - without its floating point error
function tickLabel(value) {
    return String(Number(value.toPrecision(12)));
}


// A linear axis of values - its ticks are multiples of 1, 2, or 5 (times a power of ten) and its extent is the ticks
// around the values
export function linearAxis(axisLabel, values) {
    // The values' extent - one value's is the values around it
    const valuesMin = Math.min(...values);
    const valuesMax = Math.max(...values);
    const [min, max] = valuesMax > valuesMin ? [valuesMin, valuesMax] : [valuesMin - 1, valuesMax + 1];

    // The tick step - about five ticks
    const stepMin = (max - min) / 5;
    const magnitude = 10 ** Math.floor(Math.log10(stepMin));
    const step = magnitude * [5, 2, 1].reduce((stepMultiple, multiple) => (stepMin <= multiple * magnitude ? multiple : stepMultiple), 10);

    // The ticks around the extent - a value at a tick, but for its floating point error, is at the tick
    const ticks = [];
    const tickMax = Math.ceil(max / step - tickEpsilon);
    for (let tick = Math.floor(min / step + tickEpsilon); tick <= tickMax; tick++) {
        const label = tickLabel(tick * step);
        ticks.push([Number(label), label]);
    }
    return {'label': axisLabel, 'min': ticks[0][0], 'max': ticks[ticks.length - 1][0], ticks, 'log': false};
}


// A logarithmic axis of (positive) values - its extent is the multiples of 1, 2, and 5 (times a power of ten) around the
// values, and its ticks are those multiples, or only the powers of ten if the extent is more than the ratio
export function logAxis(label, values) {
    const valuesMin = Math.min(...values);
    const valuesMax = Math.max(...values);

    // The multiples around the values - [value, multiple]
    const multiples = [];
    const maxExponent = Math.ceil(Math.log10(valuesMax)) + 1;
    for (let exponent = Math.floor(Math.log10(valuesMin)); exponent <= maxExponent; exponent++) {
        multiples.push(...[1, 2, 5].map((multiple) => [Number(tickLabel(multiple * 10 ** exponent)), multiple]));
    }
    const [min] = multiples.findLast(([value]) => value <= valuesMin);
    const [max] = multiples.find(([value]) => value >= valuesMax && value > min);
    const isTick = ([value, multiple]) => value >= min && value <= max && (multiple === 1 || max / min <= logTicksRatioMax);
    const ticks = multiples.filter(isTick).map(([value]) => [value, tickLabel(value)]);
    return {label, min, max, ticks, 'log': true};
}


// An axis of month indexes - its ticks are months, or years, and its extent is the months'
export function monthAxis(label, monthIndexes) {
    const min = Math.min(...monthIndexes);
    const max = Math.max(...monthIndexes, min + 1);
    const step = monthTickSteps.find((months) => (max - min) / months <= monthTicksMax);
    const ticks = [];
    for (let index = Math.ceil(min / step) * step; index <= max; index += step) {
        ticks.push([index, step < 12 ? monthString(index) : String(index / 12)]);
    }
    return {label, min, max, ticks, 'log': false};
}


// A line chart's model - the points are [x, y]
export function lineChart(points, xAxis, yAxis) {
    // The points' positions
    const position = ({min, max, log}, value) => (log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min));
    const xPosition = (value) => (marginLeft + (chartWidth - marginLeft - marginRight) * position(xAxis, value)).toFixed(1);
    const yPosition = (value) => (marginTop + (chartHeight - marginTop - marginBottom) * (1 - position(yAxis, value))).toFixed(1);
    const xMin = xPosition(xAxis.min);
    const xMax = xPosition(xAxis.max);
    const yMin = yPosition(yAxis.min);
    const yMax = yPosition(yAxis.max);
    const positions = points.map(([xValue, yValue]) => [xPosition(xValue), yPosition(yValue)]);

    return svg('svg', {'class': 'chart', 'viewBox': `0 0 ${chartWidth} ${chartHeight}`, 'role': 'img'}, [
        // The grid lines and the tick labels
        xAxis.ticks.map(([value, label]) => [
            svg('line', {'class': 'grid', 'x1': xPosition(value), 'y1': yMin, 'x2': xPosition(value), 'y2': yMax}),
            svg('text', {'class': 'tick', 'x': xPosition(value), 'y': yMin, 'dy': '1.4em', 'text-anchor': 'middle'}, text(label))
        ]),
        yAxis.ticks.map(([value, label]) => [
            svg('line', {'class': 'grid', 'x1': xMin, 'y1': yPosition(value), 'x2': xMax, 'y2': yPosition(value)}),
            svg('text', {'class': 'tick', 'x': marginLeft - 8, 'y': yPosition(value), 'dy': '0.35em', 'text-anchor': 'end'}, text(label))
        ]),

        // The axes' labels
        svg('text', {'class': 'label', 'x': (marginLeft + chartWidth - marginRight) / 2, 'y': chartHeight - 8, 'text-anchor': 'middle'},
            text(xAxis.label)),
        svg('text', {
            'class': 'label',
            'transform': `translate(16, ${(marginTop + chartHeight - marginBottom) / 2}) rotate(-90)`,
            'text-anchor': 'middle'
        }, text(yAxis.label)),

        // The line, and its points' markers if there are few
        svg('path', {'class': 'line', 'd': `M${positions.map(([xPoint, yPoint]) => `${xPoint},${yPoint}`).join(' L')}`}),
        positions.length <= markerPointsMax
            ? positions.map(([xPoint, yPoint]) => svg('circle', {'class': 'marker', 'cx': xPoint, 'cy': yPoint, 'r': 4}))
            : null
    ]);
}
