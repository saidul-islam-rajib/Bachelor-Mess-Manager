const fs = require('fs');
const path = require('path');
const { report, reportError } = require('./reporter');

const root = path.join(__dirname, '..', 'src', 'lib');
const month = fs.readFileSync(path.join(root, 'month.ts'), 'utf8');
const match = month.match(/export function round2\(n: number\): number \{([\s\S]*?)\n\}/);
const round2 = match ? new Function('n', match[1]) : () => NaN;
const groupReport = fs.readFileSync(path.join(root, 'group-report.ts'), 'utf8');

const results = [];
function check(name, passed) {
  results.push({ name, passed });
  if (!passed) reportError(`  FAIL  ${name}`);
}

report('--- Rounding is symmetric around zero ---');

check('round2 found', Boolean(match));
check('round2(1.005) = 1.01', round2(1.005) === 1.01);
check('round2(-1.005) = -1.01', round2(-1.005) === -1.01);
check('round2(2.675) = 2.68', round2(2.675) === 2.68);
check('round2(-2.675) = -2.68', round2(-2.675) === -2.68);
check('round2(0) is not negative zero', Object.is(round2(0), 0) && Object.is(round2(-0.001), 0));
check('round2(-0.004) = 0', round2(-0.004) === 0);
check('round2(10.5) = 10.5', round2(10.5) === 10.5);
for (const v of [0.015, 1.115, 7.285, 123.455]) {
  check(`round2(${v}) mirrors round2(-${v})`, round2(v) === -round2(-v));
}
check('group-report converts to paisa through toPaisa', /toPaisa\(cost\)/.test(groupReport) && !/Math\.round\(cost \* 100\)/.test(groupReport));

const passed = results.filter((r) => r.passed).length;
report(`${passed}/${results.length} passed`);
if (passed !== results.length) process.exitCode = 1;
