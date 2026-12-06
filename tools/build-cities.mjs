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
PREFIX schema: <http://schema.org/>
`;
const CLASSES = 'wd:Q515 wd:Q1637706 wd:Q1549591 wd:Q200250 wd:Q5119 wd:Q1093829 wd:Q22865 wd:Q3957 wd:Q2264924 wd:Q15127012 wd:Q5153359 wd:Q15284 wd:Q1115575 wd:Q747074';
const body = (extra, min) => `${PREFIX}SELECT ?c ?lab ?coord ?pop ?t ?art WHERE {
  ?c wdt:P31 ?cls . VALUES ?cls { ${CLASSES} }
  ${extra}
  ?c wdt:P1082 ?now . FILTER(?now >= ${min})
  ?c wdt:P625 ?coord .
  ?c rdfs:label ?lab . FILTER(LANG(?lab) = "en")
  OPTIONAL { ?c p:P1082 ?s . ?s ps:P1082 ?pop ; pq:P585 ?t . }
  OPTIONAL { ?art schema:about ?c ; schema:isPartOf <https://en.wikipedia.org/> . }
}`;
const QUERIES = [
  ['world cities over 250,000', body('', 250000)],
  ['Michigan cities over 3,000', body('?c wdt:P131+ wd:Q1166 .', 3000)]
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
      if (!m) continue;
      let c = cities.get(qid);
      if (!c) cities.set(qid, c = { name: r.lab.value, lat: +(+m[2]).toFixed(4), lon: +(+m[1]).toFixed(4), pts: new Map(), art: null });
      if (r.art && !c.art) c.art = decodeURIComponent(r.art.value.split('/wiki/')[1] || '').replace(/_/g, ' ') || null;
      if (!r.t || !r.pop) continue;
      const y = /^(-?\d+)-/.exec(r.t.value);
      const pop = Math.round(+r.pop.value);
      if (!y || !(pop > 0)) continue;
      const yr = +y[1];
      if (yr > new Date().getFullYear() || yr < -3000) continue;
      c.pts.set(yr, Math.max(c.pts.get(yr) || 0, pop));   // two figures for one year: keep the larger
    }
  } catch (err) { log(`${name} failed: ${err.message}`); }
}
if (!ok) { log('No city queries succeeded; keeping the old file.'); process.exit(0); }

// Wikipedia's population tables ({{US Census population}} and {{Historical populations}}) fill in
// older counts; where both sources give a year, the Wikipedia table (usually the census) wins.
function cleanNum(s) {
  s = s.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/<[^>]+>/g, '');
  const m = /^\s*~?\s*([\d,. ]+)/.exec(s);
  if (!m) return null;
  const n = +m[1].replace(/[ ,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '');
  return n > 0 && Number.isFinite(n) ? Math.round(n) : null;
}
function tablePoints(text) {
  const pts = [];
  const us = /\{\{\s*US Census population([\s\S]*?)\n\s*\}\}/i.exec(text);
  if (us) for (const mm of us[1].matchAll(/\|\s*(\d{4})\s*=\s*([^|\n]*)/g)) { const n = cleanNum(mm[2]); if (n) pts.push([+mm[1], n]); }
  const hp = /\{\{\s*Historical populations([\s\S]*?)\n\s*\}\}/i.exec(text);
  if (hp) {
    const body = hp[1].replace(/<ref[\s\S]*?<\/ref>/gi, '').replace(/<ref[^>]*\/>/gi, '').replace(/\{\{[^{}]*\}\}/g, '');
    const toks = body.split('|').map(s => s.trim()).filter(s => s && !s.includes('='));
    for (let i = 0; i + 1 < toks.length; i += 2) {
      const y = /^(\d{3,4})$/.exec(toks[i]); const n = cleanNum(toks[i + 1]);
      if (y && n) pts.push([+y[1], n]); else if (!y) i--;          // resync after a stray token
    }
  }
  return pts;
}
const withArt = [...cities.values()].filter(c => c.art);
let filled = 0;
for (let i = 0; i < withArt.length; i += 40) {
  const batch = withArt.slice(i, i + 40);
  try {
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=revisions&rvprop=content&rvslots=main&titles=' + encodeURIComponent(batch.map(c => c.art).join('|'));
    const res = await fetch(url, { headers: { 'User-Agent': 'HistoryMapped/1.0 (https://heeremahomes.github.io/mapping-history/)' } });
    const j = await res.json();
    const map = new Map();
    for (const n of (j.query.normalized || [])) map.set(n.to, n.from);
    const redir = new Map();
    for (const n of (j.query.redirects || [])) redir.set(n.to, map.get(n.from) || n.from);
    for (const p of j.query.pages || []) {
      const asked = redir.get(p.title) || map.get(p.title) || p.title;
      const c = batch.find(x => x.art === asked || x.art === p.title);
      const text = p.revisions && p.revisions[0] && p.revisions[0].slots.main.content;
      if (!c || !text) continue;
      const pts = tablePoints(text).filter(([y]) => y >= 1000 && y <= new Date().getFullYear());
      if (pts.length >= 2) { filled++; for (const [y, n] of pts) c.pts.set(y, n); }
    }
  } catch (err) { log(`Wikipedia batch ${i / 40 + 1} failed: ${err.message}`); }
  await new Promise(r => setTimeout(r, 500));
}
log(`Wikipedia population tables found for ${filled} of ${withArt.length} cities.`);

const out = [];
for (const [qid, c] of cities) {
  const pts = [...c.pts].sort((a, b) => a[0] - b[0]);
  // a count under a fifth of the one before is a misread table cell (often a year), not a real collapse
  for (let i = 1; i < pts.length; i++) if (pts[i][1] < pts[i - 1][1] * 0.2) { pts.splice(i, 1); i--; }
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
