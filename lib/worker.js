// The analysis Web Worker - a message is an analysis job, and its stock statistics and each of its portfolios are posted
// as they're computed (see runAnalysis)

import {runAnalysis} from './analysis.js';


self.onmessage = (event) => {
    runAnalysis(event.data, (message) => {
        self.postMessage(message);
    });
};
