const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { report, reportError } = require('./reporter');

const results = [];
function check(name, passed, detail) {
  results.push({ name, passed });
  if (!passed) reportError(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
}

const dir = path.join(__dirname, '..', '.github', 'workflows');
const DEPLOY_FILES = ['deploy.yml', 'ops.yml'];
const GUARD = "github.ref == 'refs/heads/develop'";

function usesSelfHosted(job) {
  const runsOn = job['runs-on'];
  const list = Array.isArray(runsOn) ? runsOn : [runsOn];
  return list.some((label) => String(label).includes('self-hosted'));
}

function triggers(doc) {
  const on = doc.on !== undefined ? doc.on : doc[true];
  if (typeof on === 'string') return { [on]: {} };
  if (Array.isArray(on)) return Object.fromEntries(on.map((t) => [t, {}]));
  return on || {};
}

function run() {
  const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  check('workflows exist', files.length > 0);
  for (const file of files) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    let doc = null;
    try {
      doc = yaml.load(text);
    } catch (error) {
      check(`${file} parses`, false, error.message);
      continue;
    }
    check(`${file} parses`, Boolean(doc && doc.jobs));
    if (!doc || !doc.jobs) continue;
    const isDeploy = DEPLOY_FILES.includes(file);
    check(`${file} never runs eas build or eas submit`, !/eas\s+(build|submit)/.test(text));
    for (const [name, job] of Object.entries(doc.jobs)) {
      if (!isDeploy) {
        check(`${file} job ${name} avoids self-hosted runners`, !usesSelfHosted(job));
      } else {
        check(`${file} job ${name} has the develop guard`, typeof job.if === 'string' && job.if.includes(GUARD));
      }
    }
    if (file === 'deploy.yml') {
      const keys = Object.keys(triggers(doc)).sort();
      check('deploy.yml triggers only on push and workflow_dispatch', keys.join(',') === 'push,workflow_dispatch', keys.join(','));
      const push = triggers(doc).push || {};
      check('deploy.yml push is limited to develop', Array.isArray(push.branches) && push.branches.length === 1 && push.branches[0] === 'develop');
    }
    if (file === 'ci.yml') {
      check('ci.yml has jobs backend, image and mobile', ['backend', 'image', 'mobile'].every((j) => doc.jobs[j]));
      check('ci.yml uses read-only permissions', doc.permissions && doc.permissions.contents === 'read');
      check('ci.yml cancels superseded runs', doc.concurrency && doc.concurrency['cancel-in-progress'] === true);
      check('ci.yml uses no secrets', !/secrets\./.test(text));
    }
  }
  const passed = results.filter((r) => r.passed).length;
  report(`${passed}/${results.length} passed`);
  if (passed !== results.length) process.exitCode = 1;
}

run();
