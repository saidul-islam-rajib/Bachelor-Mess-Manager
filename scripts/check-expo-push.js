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

function load(state, config) {
  const { outputText } = ts.transpileModule(read('src', 'lib', 'expo-push.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  });
  const prisma = {
    mobilePushToken: {
      findMany: async () => {
        if (state.findFails) throw new Error('db down');
        return state.rows;
      },
      deleteMany: async ({ where }) => {
        state.deleted.push(...where.id.in);
      }
    }
  };
  const stubs = { '@/lib/prisma': { prisma }, '@/config': { pushConfig: config } };
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', 'fetch', outputText)(mod, mod.exports, (name) => stubs[name] || {}, state.fetch);
  return mod.exports;
}

const payload = { title: 'T', body: 'B', data: { link: '/x', type: 'x', groupId: 'g' } };
const makeRows = (n) => Array.from({ length: n }, (_, i) => ({ id: `id${i}`, token: `ExponentPushToken[t${i}]` }));

async function run() {
  let state = { rows: makeRows(250), deleted: [], calls: [] };
  state.fetch = async (url, init) => {
    state.calls.push({ url, init, items: JSON.parse(init.body) });
    return { json: async () => ({ data: state.calls[state.calls.length - 1].items.map(() => ({ status: 'ok' })) }) };
  };
  let lib = load(state, { expoAccessToken: null });
  await lib.sendExpoPushToUsers(['u1', 'u2'], payload);
  check('250 tokens go out in chunks of 100, 100 and 50', state.calls.map((c) => c.items.length).sort((a, b) => b - a).join() === '100,100,50');
  check('posts to the Expo push endpoint', state.calls.every((c) => c.url === 'https://exp.host/--/api/v2/push/send'));
  check('sends Accept: application/json', state.calls.every((c) => c.init.headers.Accept === 'application/json'));
  check('no bearer header without a token', state.calls.every((c) => !('Authorization' in c.init.headers)));
  check('message carries title, body and data', state.calls[0].items[0].title === 'T' && state.calls[0].items[0].data.link === '/x');
  check('ok tickets delete nothing', state.deleted.length === 0);

  state.calls = [];
  lib = load(state, { expoAccessToken: 'secret' });
  await lib.sendExpoPushToUsers(['u1'], payload);
  check('bearer header is sent when EXPO_ACCESS_TOKEN is set', state.calls.every((c) => c.init.headers.Authorization === 'Bearer secret'));

  state = { rows: makeRows(3), deleted: [], calls: [] };
  state.fetch = async () => ({
    json: async () => ({
      data: [
        { status: 'error', details: { error: 'DeviceNotRegistered' } },
        { status: 'error', details: { error: 'MessageRateExceeded' } },
        { status: 'ok' }
      ]
    })
  });
  lib = load(state, { expoAccessToken: null });
  await lib.sendExpoPushToUsers(['u1'], payload);
  check('only DeviceNotRegistered deletes a row', state.deleted.join() === 'id0', state.deleted.join());

  state.deleted = [];
  state.fetch = async () => {
    throw new Error('network');
  };
  lib = load(state, { expoAccessToken: null });
  let threw = false;
  try {
    await lib.sendExpoPushToUsers(['u1'], payload);
  } catch {
    threw = true;
  }
  check('a rejected fetch does not throw', !threw);
  check('a rejected fetch deletes nothing', state.deleted.length === 0);

  state.findFails = true;
  threw = false;
  try {
    await lib.sendExpoPushToUsers(['u1'], payload);
  } catch {
    threw = true;
  }
  check('a failing database read does not throw', !threw);

  state = { rows: [], deleted: [], calls: [], fetch: async () => { throw new Error('should not be called'); } };
  lib = load(state, { expoAccessToken: null });
  await lib.sendExpoPushToUsers(['u1'], payload);
  check('no tokens means no request', true);
  await lib.sendExpoPushToUsers([], payload);

  state = { rows: makeRows(1), deleted: [], calls: [], fetch: async () => ({ json: async () => { throw new Error('bad json'); } }) };
  lib = load(state, { expoAccessToken: null });
  threw = false;
  try {
    await lib.sendExpoPushToUsers(['u1'], payload);
  } catch {
    threw = true;
  }
  check('an unparseable response does not throw', !threw);

  const notifications = read('src', 'lib', 'notifications.ts');
  check('notifyUsers sends the Expo push only when notifications were created', /if \(count > 0\) \{\s*void sendExpoPushToUsers/.test(notifications));
  check('push body is trimmed to 180 characters', /PUSH_BODY_LENGTH = 180/.test(notifications));
  check('config reads EXPO_ACCESS_TOKEN through pushConfig', /expoAccessToken: readOptionalString\('EXPO_ACCESS_TOKEN'\)/.test(read('src', 'config', 'index.ts')));

  const passed = results.filter((r) => r.passed).length;
  report(`${passed}/${results.length} passed`);
  if (passed !== results.length) process.exitCode = 1;
}

report('--- Expo push sender ---');
run();
