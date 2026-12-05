// Builds data/manifest.json and data/e/*.json from Wikidata.
// Usage: node scripts/build-data.mjs            (all categories)
//        node scripts/build-data.mjs war,odd    (only some, for testing)
import { createRequire } from 'node:module';
import { mkdir, writeFile, rm, readFile, appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const core = require('./build-core.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2] ? process.argv[2].split(',') : null;

const out = path.join(root, 'data');
await mkdir(out, { recursive: true });
const logFile = path.join(out, 'build-log.txt');
await writeFile(logFile, `Build started ${new Date().toISOString()}\n`);
const log = (msg) => { console.log(msg); return appendFile(logFile, msg + '\n'); };

// rows from the last successful build, used if a category fails this time
let previous = null;
try {
  const pm = JSON.parse(await readFile(path.join(out, 'manifest.json'), 'utf8'));
  const prow = [];
  for (const b of pm.buckets) {
    for (const r of JSON.parse(await readFile(path.join(out, b.file), 'utf8'))) prow.push([...r, 0]);
    if (b.deepFile) for (const r of JSON.parse(await readFile(path.join(out, b.deepFile), 'utf8'))) prow.push([...r, 1]);
  }
  previous = { manifest: pm, rows: prow };
  await log(`Previous build: ${prow.length} rows`);
} catch { await log('No previous build found.'); }

let result;
try { result = await core.build({ only, previous, log: (m) => { log(m); } }); }
catch (err) { await log('Build crashed: ' + (err.stack || err.message)); process.exit(0); }
const { manifest, files } = result;

if (manifest.total < 1000 && !only) {
  await log(`Only ${manifest.total} events came back, which looks wrong. Keeping the old data.`);
  process.exit(0);
}

for (const d of ['e', 'x']) { await rm(path.join(out, d), { recursive: true, force: true }); await mkdir(path.join(out, d), { recursive: true }); }
let bytes = 0;
for (const f of files) {
  const text = JSON.stringify(f.rows), deep = JSON.stringify(f.deepRows);
  bytes += text.length + deep.length;
  await writeFile(path.join(out, f.file), text);
  await writeFile(path.join(out, f.deepFile), deep);
}
await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
await log(`Wrote ${manifest.total} events (${manifest.deepTotal} deep) in ${files.length * 2} files (${(bytes / 1e6).toFixed(1)} MB).`);
await log('By category: ' + JSON.stringify(manifest.counts));
