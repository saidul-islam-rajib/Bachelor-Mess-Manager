const fs = require('fs');
const path = require('path');
const { report, reportError } = require('./reporter');

const file = path.join(__dirname, '..', 'src', 'pages', 'api', 'payments', '[id].ts');
const src = fs.readFileSync(file, 'utf8');
const patchStart = src.indexOf("req.method === 'PATCH') {");
const hardStart = src.indexOf("const hard = ");
const patch = src.slice(patchStart, hardStart);
const hardBlock = src.slice(hardStart, src.indexOf('const reversed = '));

const results = [];
function check(name, passed) {
  results.push({ name, passed });
  if (!passed) reportError(`  FAIL  ${name}`);
}

report('--- Payment edit and delete in closed months ---');

check('handler has a closed-month helper', /monthClosing\.findFirst/.test(src) && /reopenedAt:\s*null/.test(src));
check('PATCH checks the month of the stored payment', /dueDate/.test(patch) && /isMonthClosed/.test(patch));
check('PATCH checks the month of the new date', /date\.slice\(0,\s*7\)/.test(src));
check('PATCH rejects with 400 before updating', /paymentMonthClosed/.test(patch) && patch.indexOf('paymentMonthClosed') < patch.indexOf('updatePaymentDetails('));
check('hard delete rejects a closed month before deleting', /isMonthClosed/.test(hardBlock) && hardBlock.indexOf('isMonthClosed') < hardBlock.indexOf('hardDeletePayment('));

const passed = results.filter((r) => r.passed).length;
report(`${passed}/${results.length} passed`);
if (passed !== results.length) process.exitCode = 1;
