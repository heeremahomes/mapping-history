// Builds data/cities.json: dated population figures (census counts and estimates) for
// big cities worldwide and for Michigan's cities, from Wikidata through QLever.
// Each city: [qid, name, lat, lon, [[year, population], ...]] with years in order.
import { createRequire } from 'node:module';
import { writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { runQuery } = require('../scripts/build-core.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'data', 'cities.json');
const log = m => console.log(m);

const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
`;
const CLASSES = 'wd:Q515 wd:Q1637706 wd:Q1549591 wd:Q200250 wd:Q5119 wd:Q1093829 wd:Q22865 wd:Q3957 wd:Q2264924 wd:Q15127012 wd:Q5153359 wd:Q15284 wd:Q1115575 wd:Q747074';
const body = (extra, min) => `${PREFIX}SELECT ?c ?lab ?coord ?pop ?t WHERE {
  ?c wdt:P31 ?cls . VALUES ?cls { ${CLASSES} }
  ${extra}
  ?c wdt:P1082 ?now . FILTER(?now >= ${min})
  ?c wdt:P625 ?coord .
  ?c p:P1082 ?s . ?s ps:P1082 ?pop ; pq:P585 ?t .
  ?c rdfs:label ?lab . FILTER(LANG(?lab) = "en")
}`;
const QUERIES = [
  ['world cities over 250,000', body('', 250000)],
  ['Michigan cities over 5,000', body('?c wdt:P131+ wd:Q1166 .', 5000)]
];

const cities = new Map();
let ok = 0;
for (const [name, q] of QUERIES) {
  try {
    const rows = await runQuery(q, log);
    ok++;
    log(`${name}: ${rows.length} rows`);
    for (const r of rows) {
      const qid = r.c.value.split('/').pop();
      const m = /point\(\s*([-\d.eE]+)\s+([-\d.eE]+)\s*\)/i.exec(r.coord.value);
      const y = /^(-?\d+)-/.exec(r.t.value);
      const pop = Math.round(+r.pop.value);
      if (!m || !y || !(pop > 0)) continue;
      let c = cities.get(qid);
      if (!c) cities.set(qid, c = { name: r.lab.value, lat: +(+m[2]).toFixed(4), lon: +(+m[1]).toFixed(4), pts: new Map() });
      const yr = +y[1];
      if (yr > new Date().getFullYear() || yr < -3000) continue;
      c.pts.set(yr, Math.max(c.pts.get(yr) || 0, pop));   // two figures for one year: keep the larger
    }
  } catch (err) { log(`${name} failed: ${err.message}`); }
}
if (!ok) { log('No city queries succeeded; keeping the old file.'); process.exit(0); }

const out = [];
for (const [qid, c] of cities) {
  const pts = [...c.pts].sort((a, b) => a[0] - b[0]);
  // drop one-off spikes and dips: usually a metro-area figure mixed in with city-proper counts
  for (let i = 1; i < pts.length - 1; i++) {
    const r1 = pts[i][1] / pts[i - 1][1], r2 = pts[i][1] / pts[i + 1][1];
    if ((r1 > 2 && r2 > 2 && pts[i + 1][0] - pts[i - 1][0] < 30) || (r1 < 0.5 && r2 < 0.5 && pts[i + 1][0] - pts[i - 1][0] < 30)) { pts.splice(i, 1); i--; }
  }
  if (pts.length < 2) continue;                          // need at least two figures to show growth
  out.push([qid, c.name, c.lat, c.lon, pts]);
}
out.sort((a, b) => b[4][b[4].length - 1][1] - a[4][a[4].length - 1][1]);
if (out.length < 50) {
  try { await readFile(outFile); log(`Only ${out.length} cities; keeping the old file.`); process.exit(0); } catch {}
}
await writeFile(outFile, JSON.stringify({ built: new Date().toISOString(), cities: out }));
log(`Wrote ${out.length} cities.`);
