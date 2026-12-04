// Builds data/manifest.json and data/e/*.json from Wikidata.
// Usage: node scripts/build-data.mjs            (all categories)
//        node scripts/build-data.mjs war,odd    (only some, for testing)
import { createRequire } from 'node:module';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const core = require('./build-core.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2] ? process.argv[2].split(',') : null;

const { manifest, files } = await core.build({ only });

if (manifest.total < 1000 && !only) {
  console.error(`Only ${manifest.total} events came back, which looks wrong. Keeping the old data.`);
  process.exit(1);
}

const out = path.join(root, 'data');
await rm(path.join(out, 'e'), { recursive: true, force: true });
await mkdir(path.join(out, 'e'), { recursive: true });
let bytes = 0;
for (const f of files) {
  const text = JSON.stringify(f.rows);
  bytes += text.length;
  await writeFile(path.join(out, f.file), text);
}
await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`Wrote ${manifest.total} events in ${files.length} files (${(bytes / 1e6).toFixed(1)} MB).`);
console.log('By category:', manifest.counts);
