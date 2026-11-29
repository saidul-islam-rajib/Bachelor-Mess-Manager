const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const { report, reportError } = require('./reporter');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'bill-collections.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
const mod = { exports: {} };
const round2 = (n) => Math.round(n * 100) / 100;
const stubs = {
  '@/lib/log': { traced: (label, fn) => fn },
  '@/lib/prisma': { prisma: {} },
  '@/lib/constants': { BILL_TYPE_FILTER: {}, EXPENSE_TYPES: {}, PAYMENT_STATUS: { PAID: 'PAID', PENDING: 'PENDING', PARTIAL: 'PARTIAL', REFUND: 'REFUND' } },
  '@/lib/month': { dayToUtcDate: (d) => d, round2 }
};
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, (name) => stubs[name] || {});
const { buildCollectionState } = mod.exports;

const results = [];
function check(name, passed, detail) {
  results.push({ name, passed });
  if (!passed) reportError(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
}

report('--- Collection advance ---');

const shares = [
  { userId: 'A', userName: 'A', amount: 300 },
  { userId: 'B', userName: 'B', amount: 300 }
];
const row = (userId, amount) => ({ id: userId + amount, userId, userName: userId, amount });
const state = buildCollectionState(shares, [row('A', 300), row('C', -300)]);
const c = state.shares.find((s) => s.userId === 'C');
check('a non-share member never shows a negative advance', c && c.advance >= 0, c && String(c.advance));
check('total advance is not negative', state.advance >= 0, String(state.advance));

const positive = buildCollectionState(shares, [row('C', 50)]);
check('a non-share member who paid keeps a positive advance', positive.shares.find((s) => s.userId === 'C').advance === 50);

const passed = results.filter((r) => r.passed).length;
report(`${passed}/${results.length} passed`);
if (passed !== results.length) process.exitCode = 1;
