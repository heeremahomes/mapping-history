// Builds data/markers.json from the State of Michigan's historical marker register
// (Michigan History Center / DNR open data, ~1,800 markers with their plaque text).
// Each marker: [id, title, year, lat, lon, kind, text, city]
import { writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'data', 'markers.json');
const SERVICE = 'https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/Historical_Markers_Public_View/FeatureServer/0/query';
const FIELDS = 'markerid,markertitlefront,markername,markerdescfront,markertitleback,markerdescback,significantdate,markerstatus,markerlocationcity,tagsconcatenate';

// The register's "significant date" is an era code, not a year. Rough spans:
const ERA = {1: [1000, 1701], 2: [1700, 1816], 3: [1815, 1861], 4: [1860, 1901], 5: [1875, 1921], 6: [1915, 1946], 7: [1940, 2030], 8: [1950, 2030]};
const ERA_MID = {1: 1680, 2: 1760, 3: 1840, 4: 1880, 5: 1905, 6: 1930, 7: 1965, 8: 1990};

const clean = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function pickYear(text, era) {
  const ys = (text.match(/\b(1[5-9]\d\d|20[0-2]\d)\b/g) || []).map(Number).filter(y => y <= new Date().getFullYear());
  const span = ERA[era];
  if (span) { const y = ys.find(y => y >= span[0] && y < span[1]); if (y) return y; }
  if (ys.length) return ys[0];
  return ERA_MID[era] || null;
}

function kindOf(title, text, tags) {
  const t = (title + ' ').toLowerCase(), all = (title + ' ' + text + ' ' + tags).toLowerCase();
  if (/\b(battle|massacre|siege|skirmish|raid)\b/.test(t) || /civil war|war of 1812/.test(tags.toLowerCase()) && /\b(regiment|camp|infantry|cavalry|fort)\b/.test(t)) return 'war';
  if (/\b(fire|wreck|disaster|tornado|flood|explosion|shipwreck|sinking|epidemic)\b/.test(t)) return 'disaster';
  if (/\b(treaty|convention|council|capitol|courthouse|county seat|legislature|strike|union|suffrage)\b/.test(t)) return 'politics';
  if (/\b(born|birthplace|boyhood|grave|burial)\b/.test(t)) return 'people';
  const start = text.slice(0, 350).toLowerCase();
  const BUILT = /\b(church|chapel|cathedral|temple|synagogue|mosque|school|academy|college|university|house|home|residence|mansion|hall|hotel|inn|theater|theatre|opera|library|lighthouse|light station|depot|station|mill|bridge|building|block|store|factory|plant|company|bank|hospital|cemetery|museum|tavern|farm|park|fort)\b/;
  if (!BUILT.test(t) && !/\b(club|society|association|order|lodge|church|congregation|parish|school|company|college|hospital|league|union)\b/.test(t) && /\b(first settled|was settled|settlers|pioneers|was platted|platted|incorporated as a (village|city|town)|organized as a (village|township|city)|village of|township was|the town of|the city of)\b/.test(start)) return 'place';
  if (/\b(company|corporation|industry|factory|plant|works|mine|mining|lumber|brewery|motor)\b/.test(t) || /\b(auto industry|mining industry|lumbering industry)\b/.test(tags.toLowerCase())) return 'building';
  if (/\b(trail|road|highway|canal|railroad|railway|ferry|portage)\b/.test(t)) return 'other';
  if (/\b(indian|native|ojibwa|odawa|ottawa|potawatomi|anishinaabe|mission)\b/.test(t) || /native people/.test(tags.toLowerCase())) return 'culture';
  if (/african-american history/.test(tags.toLowerCase()) && !BUILT.test(t)) return 'politics';
  if (!BUILT.test(t) && /\b(was born|lived here|his home|her home)\b/.test(start)) return 'people';
  if (/\b(church|chapel|cathedral|temple|synagogue|mosque|school|academy|college|university|house|home|residence|mansion|hall|hotel|inn|theater|theatre|opera|library|lighthouse|light station|depot|station|mill|bridge|building|block|store|factory|plant|company|bank|hospital|cemetery|museum|tavern|farm|park|fort)\b/.test(t)) return 'building';
  if (/\b(village|township|city of|town of|settlement|founding|platted)\b/.test(t) || /\b(was founded|was platted|first settled|was settled)\b/.test(all.slice(0, 300))) return 'place';
  if (/\b(first|oldest|earliest)\b/.test(t)) return 'milestone';
  return 'building';
}

const rows = [];
for (let offset = 0; offset < 10000; offset += 1000) {
  const url = `${SERVICE}?where=1%3D1&outFields=${FIELDS}&returnGeometry=true&outSR=4326&orderByFields=OBJECTID&resultOffset=${offset}&resultRecordCount=1000&f=json`;
  let j;
  try { j = await (await fetch(url)).json(); } catch (err) { console.log('fetch failed: ' + err.message); break; }
  if (!j.features) { console.log('bad answer: ' + JSON.stringify(j).slice(0, 200)); break; }
  for (const f of j.features) {
    const a = f.attributes, g = f.geometry;
    if (!g || !isFinite(g.x) || !isFinite(g.y) || Math.abs(g.y) > 90) continue;
    const title = clean(a.markertitlefront || a.markername);
    let text = clean(a.markerdescfront);
    const back = clean(a.markerdescback), backTitle = clean(a.markertitleback);
    if (back && back !== text) text += (backTitle && backTitle !== title ? ` — ${backTitle}: ` : ' ') + back;
    if (!title || !text) continue;
    if (text.length > 1400) text = text.slice(0, 1400).replace(/\s+\S*$/, '') + '…';
    const year = pickYear(text, a.significantdate);
    if (year == null) continue;
    rows.push([a.markerid || String(rows.length), title, year, +g.y.toFixed(5), +g.x.toFixed(5),
      kindOf(title, text, a.tagsconcatenate || ''), text, clean(a.markerlocationcity)]);
  }
  if (j.features.length < 1000 && !j.exceededTransferLimit) break;
}
console.log(`Got ${rows.length} markers.`);
if (rows.length < 500) {
  try { await readFile(outFile); console.log('Too few; keeping the old file.'); process.exit(0); } catch {}
}
const kinds = {}; for (const r of rows) kinds[r[5]] = (kinds[r[5]] || 0) + 1;
console.log('By kind: ' + JSON.stringify(kinds));
await writeFile(outFile, JSON.stringify({ built: new Date().toISOString(),
  source: 'Michigan Historical Markers, Michigan History Center (State of Michigan open data)', markers: rows }));
