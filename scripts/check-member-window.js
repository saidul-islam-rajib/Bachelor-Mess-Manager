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
  report('--- Member window in Asia/Dhaka days ---');
  const { memberWindowDays } = loadMonth();
  const utc = (s) => new Date(s);
  const aug = [utc('2026-08-01T00:00:00Z'), utc('2026-09-01T00:00:00Z')];
  const sep = [utc('2026-09-01T00:00:00Z'), utc('2026-10-01T00:00:00Z')];

  const joinedSep1Dhaka = utc('2026-08-31T21:00:00Z');
  check('joined 1 Sep 03:00 Dhaka is not in August', memberWindowDays(joinedSep1Dhaka, null, ...aug).overlaps === false);
  check('joined 1 Sep 03:00 Dhaka is in September for 30 days', memberWindowDays(joinedSep1Dhaka, null, ...sep).activeDays === 30);

  const joinedAug1Dhaka = utc('2026-07-31T20:00:00Z');
  check('joined 1 Aug 02:00 Dhaka counts all 31 August days', memberWindowDays(joinedAug1Dhaka, null, ...aug).activeDays === 31);

  const leftAug31Dhaka = utc('2026-08-31T17:00:00Z');
  const leftSep1Dhaka = utc('2026-08-31T19:00:00Z');
  check('left 31 Aug 23:00 Dhaka counts 31 August days', memberWindowDays(joinedAug1Dhaka, leftAug31Dhaka, ...aug).activeDays === 31);
  check('left 31 Aug 23:00 Dhaka is not in September', memberWindowDays(joinedAug1Dhaka, leftAug31Dhaka, ...sep).overlaps === false);
  check('left 1 Sep 01:00 Dhaka is in September for 1 day', memberWindowDays(joinedAug1Dhaka, leftSep1Dhaka, ...sep).activeDays === 1);

  const sameDay = memberWindowDays(utc('2026-08-10T03:00:00Z'), utc('2026-08-10T10:00:00Z'), ...aug);
  check('joined and left the same Dhaka day counts 1 day', sameDay.overlaps && sameDay.activeDays === 1);

  const partial = [utc('2026-08-01T00:00:00Z'), utc('2026-08-11T00:00:00Z')];
  check('window cut at 11 Aug counts 10 days', memberWindowDays(joinedAug1Dhaka, null, ...partial).activeDays === 10);

  const passed = results.filter((r) => r.passed).length;
  report(`  ${passed} of ${results.length} checks held`);
  emitSummary('member-window', { total: results.length, passed, failed: results.length - passed });
  if (passed !== results.length) process.exitCode = 1;
}

try {
  run();
} catch (error) {
  reportError('Member window checks aborted.');
  reportFailure(error);
  emitSummary('member-window', { total: results.length + 1, passed: results.filter((r) => r.passed).length, failed: 1 });
  process.exitCode = 1;
}
