const fs = require('fs');
const path = require('path');
const { report, reportError } = require('./reporter');

const root = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

const results = [];
function check(name, passed) {
  results.push({ name, passed });
  if (!passed) reportError(`  FAIL  ${name}`);
}

report('--- Bills in closed months ---');

const closings = read('src', 'lib', 'closings.ts');
check('closings lib exports isMonthClosed', /export async function isMonthClosed/.test(closings));
check('isMonthClosed ignores reopened closings', /reopenedAt:\s*null/.test(closings));

const post = read('src', 'pages', 'api', 'groups', '[id]', 'bills.ts');
const postFrom = post.indexOf("req.method === 'POST'");
const postBody = post.slice(postFrom);
const postGuard = postBody.indexOf('isMonthClosed(');
check('POST checks the closed month of the bill date', postGuard !== -1 && /isMonthClosed\(groupId,\s*date\.slice\(0,\s*7\)\)/.test(postBody));
check('POST guard runs before the bill is created', postGuard !== -1 && postGuard < postBody.indexOf('$transaction'));
check('POST rejects with 400', /isMonthClosed[\s\S]{0,120}badRequest\(res, strings\.errors\.billMonthClosed\)/.test(postBody));

const item = read('src', 'pages', 'api', 'bills', '[id].ts');
const itemFirstWrite = item.indexOf('prisma.$transaction');
const itemGuards = [...item.matchAll(/isMonthClosed\(/g)].map((m) => m.index);
check('PATCH/DELETE check the stored bill month', /isMonthClosed\(bill\.groupId,\s*utcDateToDay\(bill\.date\)\.slice\(0,\s*7\)\)/.test(item));
check('PATCH checks the new date month', /isMonthClosed\(bill\.groupId,\s*date\.slice\(0,\s*7\)\)/.test(item));
const itemLastWrite = item.lastIndexOf('prisma.$transaction');
check('stored-month guard runs before DELETE writes', itemGuards.length >= 1 && itemGuards[0] < itemFirstWrite);
check('date guard runs before PATCH writes', itemGuards.length >= 2 && itemGuards[itemGuards.length - 1] < itemLastWrite);
check('item route rejects with 400', (item.match(/badRequest\(res, strings\.errors\.billMonthClosed\)/g) || []).length >= 2);

const en = read('src', 'lib', 'i18n', 'locales', 'en.ts');
check('billMonthClosed string exists', /billMonthClosed:/.test(en));

const passed = results.filter((r) => r.passed).length;
report(`${passed}/${results.length} passed`);
if (passed !== results.length) process.exitCode = 1;
