const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const { report, reportError } = require('./reporter');

const results = [];
function check(name, passed, detail) {
  results.push({ name, passed });
  if (!passed) reportError(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
}

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

function load() {
  const { outputText } = ts.transpileModule(read('src', 'lib', 'mobile-push-token.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  });
  const module = { exports: {} };
  new Function('module', 'exports', outputText)(module, module.exports);
  return module.exports;
}

function run() {
  const lib = load();
  const good = 'ExponentPushToken[abc123_XYZ-0]';
  check('accepts ExponentPushToken', lib.isExpoPushToken(good));
  check('accepts ExpoPushToken', lib.isExpoPushToken('ExpoPushToken[abc]'));
  check('rejects empty brackets', !lib.isExpoPushToken('ExponentPushToken[]'));
  check('rejects a plain string', !lib.isExpoPushToken('abc'));
  check('rejects a trailing suffix', !lib.isExpoPushToken('ExponentPushToken[a]x'));
  check('rejects a non-string', !lib.isExpoPushToken(42) && !lib.isExpoPushToken(null));
  check('rejects an oversized token', !lib.isExpoPushToken(`ExponentPushToken[${'a'.repeat(300)}]`));

  check('register accepts ios', lib.parsePushRegistration({ token: good, platform: 'ios' })?.platform === 'ios');
  check('register accepts android', lib.parsePushRegistration({ token: good, platform: 'android' })?.platform === 'android');
  check('register rejects unknown platform', lib.parsePushRegistration({ token: good, platform: 'web' }) === null);
  check('register rejects missing platform', lib.parsePushRegistration({ token: good }) === null);
  check('register rejects bad token', lib.parsePushRegistration({ token: 'nope', platform: 'ios' }) === null);
  check('register rejects null body', lib.parsePushRegistration(null) === null && lib.parsePushRegistration('x') === null);
  check('unregister accepts a token', lib.parsePushUnregistration({ token: good })?.token === good);
  check('unregister rejects bad token', lib.parsePushUnregistration({ token: 'nope' }) === null);

  const register = read('src', 'pages', 'api', 'mobile', 'v1', 'push', 'register.ts');
  const unregister = read('src', 'pages', 'api', 'mobile', 'v1', 'push', 'unregister.ts');
  for (const [name, src] of [['register', register], ['unregister', unregister]]) {
    check(`${name} allows only POST`, /req\.method !== 'POST'/.test(src));
    check(`${name} reads the session through getSessionUser`, /getSessionUser\(req/.test(src));
    check(`${name} returns 401 without a session`, /unauthorized\(res\)/.test(src));
    check(`${name} is wrapped in withAudit`, /export default withAudit\(handler\)/.test(src));
  }
  check('register upserts by token and moves it to the caller', /upsert\(\{[\s\S]*where: \{ token[\s\S]*update: \{ userId: sessionUser\.id/.test(register));
  check('register sets lastSeenAt', /lastSeenAt: now/.test(register));
  check('unregister deletes only the caller row', /deleteMany\(\{ where: \{ token: unregistration\.token, userId: sessionUser\.id \}/.test(unregister));
  check('unregister is ok when nothing existed', !/delete\(\{/.test(unregister));

  const mw = read('src', 'middleware.ts');
  check('middleware does not make push routes public', !/'\/api\/mobile\/v1\/push/.test(mw) && !/'\/api\/mobile\/v1'/.test(mw));

  const schema = read('prisma', 'schema.prisma');
  const model = (schema.match(/model MobilePushToken \{[\s\S]*?\n\}/) || [''])[0];
  check('schema has MobilePushToken', model.length > 0);
  check('token is unique', /token\s+String\s+@unique/.test(model));
  check('user relation cascades', /onDelete: Cascade/.test(model));
  check('userId is indexed', /@@index\(\[userId\]\)/.test(model));
  check('PushSubscription is untouched', /model PushSubscription \{[\s\S]*?endpoint\s+String\s+@unique/.test(schema));
  const dir = fs.readdirSync(path.join(root, 'prisma', 'migrations')).filter((d) => /mobile_push_token/.test(d));
  check('one migration file creates the table', dir.length === 1);
  if (dir.length === 1) {
    const sql = read('prisma', 'migrations', dir[0], 'migration.sql');
    check('migration creates the table, unique index, user index and cascade FK',
      /CREATE TABLE "MobilePushToken"/.test(sql) && /CREATE UNIQUE INDEX "MobilePushToken_token_key"/.test(sql) &&
      /CREATE INDEX "MobilePushToken_userId_idx"/.test(sql) && /ON DELETE CASCADE/.test(sql));
  }

  const spec = JSON.parse(read('docs', 'api', 'mobile-openapi.json'));
  for (const route of ['register', 'unregister']) {
    const op = spec.paths[`/api/mobile/v1/push/${route}`]?.post;
    check(`contract has POST push/${route}`, Boolean(op));
    check(`push/${route} needs a bearer token and documents 400 and 401`, Boolean(op && op.security?.[0]?.bearer && op.responses['400'] && op.responses['401']));
  }
  const reg = spec.components.schemas.PushRegisterRequest;
  check('PushRegisterRequest requires token and platform', Boolean(reg && reg.required.includes('token') && reg.required.includes('platform')));

  const passed = results.filter((r) => r.passed).length;
  report(`${passed}/${results.length} passed`);
  if (passed !== results.length) process.exitCode = 1;
}

run();
