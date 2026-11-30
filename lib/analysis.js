// The Markowitz portfolio analysis - a port of Program HOBBS, Fortran 2.1, 09/13/67 (see original/)


// The magnitude below which a pivot is zero - the matrix is singular
const singularEpsilon = 1e-9;


// Run an analysis job - {"symbols", "relatives", "horizonRelatives", "horizon", "targets"}, the run's stocks, their
// monthly price relatives over the analysis period and over the projection (null if its months haven't passed), the
// projection's months, and the target annual returns. Posts {"type": "stocks", "stocks": stocks} (the stocks'
// statistics), {"type": "portfolio", "portfolio": portfolio} for each target return, in order, and {"type": "done"}.
export function runAnalysis({symbols, relatives, horizonRelatives, horizon, targets}, post) {
    const {stocks, covariance, expected, growths} = analyzeStocks(symbols, relatives, horizonRelatives, horizon);
    post({'type': 'stocks', stocks});
    for (const target of targets) {
        post({'type': 'portfolio', 'portfolio': computePortfolio(symbols, covariance, expected, growths, horizon, target)});
    }
    post({'type': 'done'});
}


// Compute a run's stock statistics, and the stocks' covariance, projected monthly returns, and growths over the
// projection (null if its months haven't passed) - each target return's portfolio is computed from them. Each stock's
// monthly percent returns are regressed on time - the projected return is the trend's return at the end of the
// projection, and the risk is the variance (and covariance) of the returns about their trend.
export function analyzeStocks(symbols, relatives, horizonRelatives, horizon) {
    const stockCount = symbols.length;
    const monthCount = relatives[0].length;
    const xBar = (monthCount + 1) / 2;
    let sumX2 = 0;
    for (let month = 1; month <= monthCount; month++) {
        sumX2 += (month - xBar) ** 2;
    }

    // Regress each stock's monthly percent returns on time
    const stocks = [];
    const expected = [];
    const growths = [];
    const residuals = [];
    for (let ixStock = 0; ixStock < stockCount; ixStock++) {
        const returns = relatives[ixStock].map((relative) => (relative - 1) * 100);
        let yBar = 0;
        let sumXY = 0;
        for (let ixMonth = 0; ixMonth < monthCount; ixMonth++) {
            yBar += returns[ixMonth];
            sumXY += (ixMonth + 1 - xBar) * returns[ixMonth];
        }
        yBar /= monthCount;
        const slope = sumXY / sumX2;
        const intercept = yBar - slope * xBar;
        const projected = yBar + slope * (monthCount + horizon - xBar);

        // The residuals about the trend
        const stockResiduals = new Float64Array(monthCount);
        let variance = 0;
        for (let ixMonth = 0; ixMonth < monthCount; ixMonth++) {
            const residual = returns[ixMonth] - intercept - slope * (ixMonth + 1);
            stockResiduals[ixMonth] = residual;
            variance += residual * residual;
        }

        // The growth over the projection, if its months have passed
        const stockHorizonRelatives = horizonRelatives[ixStock];
        const growth = stockHorizonRelatives !== null ? stockHorizonRelatives.reduce((product, relative) => product * relative, 1) : null;

        const stock = {
            'symbol': symbols[ixStock],
            'expectedReturn': annualReturn(1 + projected / 100, 12),
            'variance': variance / monthCount
        };
        if (growth !== null) {
            stock.realizedReturn = annualReturn(growth, 12 / horizon);
        }
        stocks.push(stock);
        expected.push(projected);
        growths.push(growth);
        residuals.push(stockResiduals);
    }

    // The covariance matrix of the residuals - it's symmetric, so each pair of stocks is computed once
    const covariance = residuals.map(() => new Float64Array(stockCount));
    for (let ixStockI = 0; ixStockI < stockCount; ixStockI++) {
        const residualsI = residuals[ixStockI];
        for (let ixStockJ = ixStockI; ixStockJ < stockCount; ixStockJ++) {
            const residualsJ = residuals[ixStockJ];
            let sum = 0;
            for (let ixMonth = 0; ixMonth < monthCount; ixMonth++) {
                sum += residualsI[ixMonth] * residualsJ[ixMonth];
            }
            covariance[ixStockI][ixStockJ] = sum / monthCount;
            covariance[ixStockJ][ixStockI] = sum / monthCount;
        }
    }

    return {stocks, covariance, expected, growths};
}


// Annualize a growth ratio - returns the annual percent return. A growth below zero (e.g. a projected monthly return
// below -100%) is a total loss.
export function annualReturn(growth, periodsPerYear) {
    return (Math.max(growth, 0) ** periodsPerYear - 1) * 100;
}


// Compute a target annual return's minimum-variance portfolio. The weights that minimize the variance, with the target
// return and weights that sum to one, solve the Lagrangian's linear system - the covariance matrix bordered by the
// expected returns and ones, with the right-hand side zeros, the target return, and one. If a weight is negative, delete
// its stock (the most negative) and solve again. The system's matrix is inverted once - the weights are its inverse's
// last two columns, scaled by the target return and one - and a deleted stock's row and column are removed from the
// inverse (an O(n^2) update, rather than an O(n^3) solve).
export function computePortfolio(symbols, covariance, expected, growths, horizon, target) {
    const targetMonthly = ((1 + target / 100) ** (1 / 12) - 1) * 100;
    const stockCount = symbols.length;
    const stockIndexes = symbols.map((_symbol, ixStock) => ixStock);
    const deleted = [];
    const deletedWeights = [];
    const unsolved = {target, 'solved': false, 'allocations': [], deleted, deletedWeights};
    const inverse = invertMatrix(portfolioSystem(covariance, expected, stockIndexes));
    if (inverse === null) {
        return unsolved;
    }

    // The inverse's rows and columns - the stocks not deleted, and the two constraints
    const active = [...stockIndexes, stockCount, stockCount + 1];
    const computeWeights = () => stockIndexes.map(
        (stockIndex) => targetMonthly * inverse[stockIndex][stockCount] + inverse[stockIndex][stockCount + 1]
    );
    let weights = computeWeights();
    let ixMinimum = mostNegativeIndex(weights);
    while (ixMinimum !== -1) {
        // Delete the stock, with the most negative weight, from the portfolio
        const stockIndex = stockIndexes[ixMinimum];
        deleted.push(symbols[stockIndex]);
        deletedWeights.push(weights[ixMinimum]);
        stockIndexes.splice(ixMinimum, 1);
        active.splice(ixMinimum, 1);

        // One stock can't meet both constraints - its system is singular, but the updated inverse's rounding error can
        // hide that from the singular test. Otherwise, delete the stock's row and column from the inverse.
        if (stockIndexes.length < 2 || !inverseDelete(inverse, active, stockIndex)) {
            return unsolved;
        }
        weights = computeWeights();
        ixMinimum = mostNegativeIndex(weights);
    }

    // The portfolio's allocations, variance, and realized return
    const allocations = [];
    let variance = 0;
    let growth = 0;
    for (const [ixIndex, stockIndex] of stockIndexes.entries()) {
        const weight = weights[ixIndex];
        allocations.push({'symbol': symbols[stockIndex], weight});
        for (const [ixIndexJ, stockIndexJ] of stockIndexes.entries()) {
            variance += weight * weights[ixIndexJ] * covariance[stockIndex][stockIndexJ];
        }
        const stockGrowth = growths[stockIndex];
        growth = growth !== null && stockGrowth !== null ? growth + weight * stockGrowth : null;
    }
    const portfolio = {target, 'solved': true, allocations, deleted, deletedWeights, variance};
    if (growth !== null) {
        portfolio.realizedReturn = annualReturn(growth, 12 / horizon);
    }
    return portfolio;
}


// Find the index of the most negative value - -1 if no value is negative
function mostNegativeIndex(values) {
    let ixMinimum = -1;
    let minimum = 0;
    for (const [ixValue, value] of values.entries()) {
        if (value < minimum) {
            minimum = value;
            ixMinimum = ixValue;
        }
    }
    return ixMinimum;
}


// Create the matrix of the portfolio's linear system - the covariance matrix bordered by the expected returns and ones
export function portfolioSystem(covariance, expected, stockIndexes) {
    const stockCount = stockIndexes.length;
    const matrix = [];
    const expectedRow = new Float64Array(stockCount + 2);
    const onesRow = new Float64Array(stockCount + 2);
    for (const [ixIndex, stockIndex] of stockIndexes.entries()) {
        const row = new Float64Array(stockCount + 2);
        for (const [ixIndexJ, stockIndexJ] of stockIndexes.entries()) {
            row[ixIndexJ] = covariance[stockIndex][stockIndexJ];
        }
        row[stockCount] = expected[stockIndex];
        row[stockCount + 1] = 1;
        matrix.push(row);
        expectedRow[ixIndex] = expected[stockIndex];
        onesRow[ixIndex] = 1;
    }
    matrix.push(expectedRow, onesRow);
    return matrix;
}


// Invert a matrix, in place, with Gauss-Jordan elimination and partial pivoting - returns the inverse, or null if the
// matrix is singular ("D WAS ZERO, NO SOLUTION"). Each pivot column becomes the inverse's column, so the row
// interchanges are undone as column interchanges, in reverse order (Numerical Recipes' "gaussj").
export function invertMatrix(matrix) {
    const size = matrix.length;
    const pivotIndexes = [];
    for (let ixColumn = 0; ixColumn < size; ixColumn++) {
        // Find the pivot row - the first row with the column's largest magnitude
        let ixPivot = ixColumn;
        let pivotMagnitude = Math.abs(matrix[ixColumn][ixColumn]);
        for (let ixRow = ixColumn + 1; ixRow < size; ixRow++) {
            const magnitude = Math.abs(matrix[ixRow][ixColumn]);
            if (magnitude > pivotMagnitude) {
                pivotMagnitude = magnitude;
                ixPivot = ixRow;
            }
        }
        if (pivotMagnitude < singularEpsilon) {
            return null;
        }
        pivotIndexes.push(ixPivot);

        // Swap the pivot row into place and normalize it
        const pivotRow = matrix[ixPivot];
        matrix[ixPivot] = matrix[ixColumn];
        matrix[ixColumn] = pivotRow;
        const pivotInverse = 1 / pivotRow[ixColumn];
        pivotRow[ixColumn] = 1;
        for (let ixValue = 0; ixValue < size; ixValue++) {
            pivotRow[ixValue] *= pivotInverse;
        }

        // Eliminate the column from the other rows
        for (let ixRow = 0; ixRow < size; ixRow++) {
            const row = matrix[ixRow];
            const factor = row[ixColumn];
            if (ixRow !== ixColumn && factor !== 0) {
                row[ixColumn] = 0;
                for (let ixValue = 0; ixValue < size; ixValue++) {
                    row[ixValue] -= factor * pivotRow[ixValue];
                }
            }
        }
    }

    // Undo the row interchanges as column interchanges, in reverse order
    for (let ixColumn = size - 1; ixColumn >= 0; ixColumn--) {
        const ixPivot = pivotIndexes[ixColumn];
        if (ixPivot !== ixColumn) {
            for (const row of matrix) {
                const value = row[ixPivot];
                row[ixPivot] = row[ixColumn];
                row[ixColumn] = value;
            }
        }
    }
    return matrix;
}


// Remove an index's row and column from a symmetric matrix's inverse, in place - the inverse's other active rows and
// columns become the inverse of the matrix without the index's row and column. Returns false if that matrix is singular
// - the index's diagonal value is zero, relative to its row.
export function inverseDelete(inverse, active, index) {
    const indexRow = inverse[index];
    const diagonal = indexRow[index];
    let rowMagnitude = Math.abs(diagonal);
    for (const ixValue of active) {
        rowMagnitude = Math.max(rowMagnitude, Math.abs(indexRow[ixValue]));
    }
    if (Math.abs(diagonal) < singularEpsilon * rowMagnitude) {
        return false;
    }
    for (const ixRow of active) {
        const row = inverse[ixRow];
        const factor = row[index] / diagonal;
        if (factor !== 0) {
            for (const ixValue of active) {
                row[ixValue] -= factor * indexRow[ixValue];
            }
        }
    }
    return true;
}
