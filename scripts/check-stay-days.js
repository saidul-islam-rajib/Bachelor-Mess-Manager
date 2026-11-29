const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const { report, reportError, reportFailure } = require('./reporter');
const { emitSummary } = require('./test-result');

const results = [];

function check(name, passed, detail) {
  results.push({ name, passed, detail });
  if (!passed) reportError(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
}

function loadMonth() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'month.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const module = { exports: {} };
  const config = { appConfig: { timeZone: 'Asia/Dhaka' }, dateConfig: { dayKeyLocale: 'en-CA', dayKeyTimeZone: 'UTC' }, uiConfig: {} };
  new Function('module', 'exports', 'require', outputText)(module, module.exports, () => config);
  return module.exports;
}

function run() {
  report('--- Stay days in Asia/Dhaka days ---');
  const { stayDaysBetween } = loadMonth();
  const utc = (s) => new Date(s);
  check('joined 23:00 Dhaka, checked 01:00 Dhaka next day is 2 days', stayDaysBetween(utc('2026-09-01T17:00:00Z'), utc('2026-09-01T19:00:00Z')) === 2);
  check('joined today counts 1 day', stayDaysBetween(utc('2026-09-01T03:00:00Z'), utc('2026-09-01T10:00:00Z')) === 1);
  check('joined 10 Aug, left 20 Aug counts 11 days', stayDaysBetween(utc('2026-08-10T03:00:00Z'), utc('2026-08-20T03:00:00Z')) === 11);
  check('end before join is 0', stayDaysBetween(utc('2026-09-02T03:00:00Z'), utc('2026-09-01T03:00:00Z')) === 0);

  const passed = results.filter((r) => r.passed).length;
  report(`  ${passed} of ${results.length} checks held`);
  emitSummary('stay-days', { total: results.length, passed, failed: results.length - passed });
  if (passed !== results.length) process.exitCode = 1;
}

try {
  run();
} catch (error) {
  reportError('Stay days checks aborted.');
  reportFailure(error);
  emitSummary('stay-days', { total: results.length + 1, passed: results.filter((r) => r.passed).length, failed: 1 });
  process.exitCode = 1;
}
