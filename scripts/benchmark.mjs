import {runBenchmark} from '../backend/benchmark.js';
const result=runBenchmark();console.log(JSON.stringify(result,null,2));if(result.conservationViolations)process.exitCode=1;
