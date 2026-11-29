const args = process.argv.slice(2);
const opts = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i];
  if (!key || !key.startsWith('--') || args[i + 1] === undefined) {
    console.error('usage: node scripts/log-view.js [--level warn] [--rid id] [--uid id] [--src ios|android|web|api|cron] [--event prefix]');
    process.exit(2);
  }
  opts[key.slice(2)] = args[i + 1];
}

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel = LEVELS[opts.level] || 0;

function parse(raw) {
  const start = raw.indexOf('{');
  if (start < 0) return null;
  try {
    const value = JSON.parse(raw.slice(start));
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function matches(entry) {
  if (minLevel && (LEVELS[entry.level] || 0) < minLevel) return false;
  if (opts.rid && entry.rid !== opts.rid) return false;
  if (opts.uid && String(entry.uid) !== opts.uid) return false;
  if (opts.src && entry.src !== opts.src) return false;
  if (opts.event && !String(entry.event || '').startsWith(opts.event)) return false;
  return true;
}

function format(entry) {
  const { ts, level, event, src, rid, uid, ...rest } = entry;
  const head = [ts, String(level || '').toUpperCase().padEnd(5), src || '-', event || '-'];
  if (rid) head.push(`rid=${rid}`);
  if (uid) head.push(`uid=${uid}`);
  const tail = Object.keys(rest).length ? JSON.stringify(rest) : '';
  return tail ? `${head.join(' ')} ${tail}` : head.join(' ');
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  const lines = buffer.split('\n');
  buffer = lines.pop();
  for (const raw of lines) handle(raw);
});
process.stdin.on('end', () => {
  if (buffer) handle(buffer);
});

function handle(raw) {
  const entry = parse(raw);
  if (!entry) {
    console.log(raw);
    return;
  }
  if (matches(entry)) console.log(format(entry));
}
