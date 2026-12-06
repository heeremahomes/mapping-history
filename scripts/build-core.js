// History Mapped — dataset builder (shared core)
// Pulls dated, mapped events from Wikidata through the QLever SPARQL service and
// turns them into compact rows grouped into time buckets.
// Runs in Node 18+ (GitHub Actions, via build-data.mjs) and in a browser (for testing).
(function (root) {
  'use strict';

  const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
  const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
`;

  // Categories, in priority order: an item that fits two categories goes in the first.
  // minLinks = how many Wikipedia language editions must cover it worldwide (a measure of notability).
  // Pins at or above minLinks are 'core' and show at any zoom; pins down to deepLinks are 'deep'
  // and load only when zoomed in. regionLinks = the much lower bar used inside REGION (Michigan).
  const CATEGORIES = [
    { key: 'people', name: 'Famous people born', minLinks: 35, deepLinks: 22, regionLinks: 2, kind: 'people',
      slices: [[-3000, 1499], [1500, 1699], [1700, 1799], [1800, 1839], [1840, 1869], [1870, 1894], [1895, 1914], [1915, 1934], [1935, 1949], [1950, 1964], [1965, 1979], [1980, 2026]] },
    { key: 'odd', name: 'Odd stories', minLinks: 2, deepLinks: 0, regionLinks: 0, kind: 'event',
      roots: ['Q132821','Q3030513','Q318296','Q53706','Q598041','Q40728071','Q190084','Q44342','Q189349',
              'Q191503','Q507850','Q56458151','Q511866','Q1756454','Q12890393','Q2401485','Q273182','Q2999003'] },
    { key: 'war', name: 'Wars & battles', minLinks: 4, deepLinks: 0, regionLinks: 0, kind: 'event',
      roots: ['Q178561','Q188055','Q645883','Q3199915','Q124734','Q45382','Q177716','Q486775','Q10855380'] },
    { key: 'disaster', name: 'Disasters', minLinks: 4, deepLinks: 0, regionLinks: 0, kind: 'event',
      roots: ['Q3839081','Q8065','Q171558','Q168983','Q179057','Q44512','Q168247'] },
    { key: 'politics', name: 'Politics & society', minLinks: 3, deepLinks: 0, regionLinks: 0, kind: 'event',
      roots: ['Q131569','Q273120','Q124757','Q10931','Q2223653','Q3882219','Q49776','Q172754'] },
    { key: 'culture', name: 'Culture & sports', minLinks: 6, deepLinks: 1, regionLinks: 0, kind: 'event',
      roots: ['Q16510064','Q132241','Q4504495','Q476300','Q182832','Q464980','Q15275719','Q27968055','Q2627975','Q5389'] },
    { key: 'other', name: 'Other events', minLinks: 8, deepLinks: 2, regionLinks: 0, kind: 'other',
      slices: [[-3000, 1499], [1500, 1699], [1700, 1799], [1800, 1859], [1860, 1899], [1900, 1929], [1930, 1949], [1950, 1969], [1970, 1989], [1990, 2005], [2006, 2026]] },
    { key: 'building', name: 'Buildings & institutions', minLinks: 12, deepLinks: 4, regionLinks: 0, kind: 'building', slices: [[-3000, 1499], [1500, 1799], [1800, 1899], [1900, 1949], [1950, 1989], [1990, 2026]] },
    { key: 'place', name: 'Towns & cities founded', minLinks: 15, deepLinks: 5, regionLinks: 0, kind: 'place', slices: [[-3000, 1499], [1500, 1799], [1800, 1899], [1900, 1949], [1950, 1989], [1990, 2026]] },
    { key: 'michigan', name: 'Michigan (sorted into the kinds above)', regionOnly: true, regionLinks: 0, kind: 'any',
      regionSlices: [[-3000, 1899], [1900, 1949], [1950, 1979], [1980, 1999], [2000, 2026]] }
  ];

  // The region that gets the deep treatment: anything Wikidata places in Michigan (P131).
  // Regions that get a deep pass with much lower notability bars than the worldwide one.
  //  - Michigan: everything Wikidata places in the state.
  //  - The rest of the world outside Europe, the US and Russia (Canada included): Wikipedia's coverage leans
  //    heavily toward Europe and North America, so those regions look empty with the worldwide bar.
  const SPARSE_CONTINENTS = 'wd:Q15 wd:Q48 wd:Q18 wd:Q538 wd:Q49 wd:Q3960 wd:Q55643'; // Africa, Asia, S. America, Oceania, N. America, Australia
  const REGIONS = [
    { key: 'michigan', name: 'Michigan', links: { people: 2, default: 0 },
      filter: v => `${v} wdt:P131* wd:Q1166 .` },
    { key: 'world', name: 'Africa, Asia, Latin America, Canada & Oceania', links: { people: 12, building: 1, place: 1, other: 0 },
      only: ['people', 'building', 'place', 'other'],
      slices: [[-3000, 1799], [1800, 1899], [1900, 1929], [1930, 1959], [1960, 1989], [1990, 2026]],
      countries: [],
      // the country list is looked up once per build (joining on continents inside each query is too slow)
      prepare: async (run) => {
        const rows = await run(`${PREFIX}SELECT DISTINCT ?cty WHERE { ?cty wdt:P31 wd:Q6256 . VALUES ?cont { ${SPARSE_CONTINENTS} } ?cty wdt:P30 ?cont . FILTER(?cty NOT IN (wd:Q30, wd:Q159)) }`);
        return rows.map(b => 'wd:' + b.cty.value.split('/').pop());
      },
      filter(v) { return `VALUES ?cty { ${this.countries.join(' ')} } ${v} wdt:P17 ?cty .`; } }
  ];
  const REGION = REGIONS[0]; // kept for older callers
  function regionFilter(region, v) { return region.filter(v); }

  const LABELS = `
  ?item rdfs:label ?label . FILTER(LANG(?label) = "en")
  OPTIONAL { ?typeItem rdfs:label ?tl . FILTER(LANG(?tl) = "en") }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }`;
  const SELECT = `SELECT ?item (SAMPLE(?label) AS ?l) (SAMPLE(?coord) AS ?c) (MIN(?date) AS ?d) (SAMPLE(?sl) AS ?s) (SAMPLE(?tl) AS ?t) (SAMPLE(?article) AS ?a) WHERE {`;

  // opts: { slice: [fromYear, toYear], region: one of REGIONS }
  function queryFor(cat, opts) {
    opts = opts || {};
    const slice = opts.slice, region = opts.region;
    const links = region ? (region.links[cat.key] ?? region.links.default ?? 0) : (cat.deepLinks ?? cat.minLinks);
    // inside the region, items with no Wikipedia article at all still count
    const sitelinks = links === 0
      ? `OPTIONAL { ?item wikibase:sitelinks ?sl0 } BIND(COALESCE(?sl0, 0) AS ?sl)`
      : `?item wikibase:sitelinks ?sl . FILTER(?sl >= ${links})`;
    if (cat.kind === 'people') {
      // People are queried without grouping: it is many times faster on QLever.
      return `${PREFIX}SELECT ?item (?label AS ?l) (?coord AS ?c) (?date AS ?d) (?sl AS ?s) (?article AS ?a) WHERE {
  ?item wdt:P31 wd:Q5 ; wikibase:sitelinks ?sl . FILTER(?sl >= ${links})
  ?item wdt:P569 ?date .
  ${slice ? `FILTER(YEAR(?date) >= ${slice[0]} && YEAR(?date) <= ${slice[1]})` : ''}
  ?item wdt:P19 ?place . ?place wdt:P625 ?coord .
  ${region ? regionFilter(region, '?place') : ''}
  ?item rdfs:label ?label . FILTER(LANG(?label) = "en")
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
}`;
    }
    if (cat.kind === 'other' || cat.kind === 'any' || (region && (cat.kind === 'building' || cat.kind === 'place'))) {
      // Catch-all kinds are asked without grouping (much lighter on QLever); duplicates are dropped later.
      const sl = links === 0
        ? `OPTIONAL { ?item wikibase:sitelinks ?s0 } BIND(COALESCE(?s0, 0) AS ?s)`
        : `?item wikibase:sitelinks ?s . FILTER(?s >= ${links})`;
      const dates = cat.kind === 'other' ? 'wdt:P585' : cat.kind === 'building' ? 'wdt:P571|wdt:P1619' : cat.kind === 'place' ? 'wdt:P571' : 'wdt:P571|wdt:P585|wdt:P580|wdt:P1619';
      const cls = cat.kind === 'building' ? '?item wdt:P31 ?ty . ?ty wdt:P279* wd:Q811979 .'
        : cat.kind === 'place' ? '?item wdt:P31 ?ty . ?ty wdt:P279* wd:Q486972 .'
        : 'OPTIONAL { ?item wdt:P31 ?ty }';
      return `${PREFIX}SELECT ?item ?l ?c ?d ?s ?t ?a WHERE {
  ${region ? regionFilter(region, '?item') : ''}
  ${sl}
  ?item ${dates} ?d ; wdt:P625 ?c .
  ${slice ? `FILTER(YEAR(?d) >= ${slice[0]} && YEAR(?d) <= ${slice[1]})` : ''}
  ${cls}
  ?item rdfs:label ?l . FILTER(LANG(?l) = "en")
  ${cat.kind === 'other' || cat.kind === 'any' ? 'FILTER NOT EXISTS { ?item wdt:P31 wd:Q5 }' : ''}
  OPTIONAL { ?ty rdfs:label ?t . FILTER(LANG(?t) = "en") }
  OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
}`;
    }
    let body;
    if (cat.kind === 'event') {
      body = `VALUES ?root { ${cat.roots.map(q => 'wd:' + q).join(' ')} }
  ?item wdt:P31 ?typeItem . ?typeItem wdt:P279* ?root .
  ?item wdt:P625 ?coord .
  ?item wdt:P585|wdt:P580 ?date .`;
    } else if (cat.kind === 'building') {
      body = `?item wdt:P31 ?typeItem . ?typeItem wdt:P279* wd:Q811979 .
  ?item wdt:P625 ?coord .
  ?item wdt:P571|wdt:P1619 ?date .`;
    } else if (cat.kind === 'place') {
      body = `?item wdt:P31 ?typeItem . ?typeItem wdt:P279* wd:Q486972 .
  ?item wdt:P625 ?coord ; wdt:P571 ?date .`;
    }
    return `${PREFIX}${SELECT}
  ${body}
  ${slice ? `FILTER(YEAR(?date) >= ${slice[0]} && YEAR(?date) <= ${slice[1]})` : ''}
  ${region ? regionFilter(region, '?item') : ''}
  ${sitelinks}
  ${LABELS}
} GROUP BY ?item LIMIT 200000`;
  }

  // Catch-all rows (Other events, Michigan) are sorted into the regular kinds by what Wikidata says they are.
  const RULES = [
    ['war',      /\b(battle|siege|massacre|invasion|bombing|skirmish|military operation|military campaign|war)\b/],
    ['disaster', /(flood|storm|surge|hurricane|tornado|cyclone|typhoon|earthquake|eruption|explosion|accident|crash|disaster|wreck|collapse|derailment|epidemic|pandemic|outbreak|famine|conflagration|blizzard|avalanche|landslide|oil spill|heat wave)/],
    ['politics', /(election|referendum|protest|demonstration|\bstrike\b|riot|treaty|summit|assassination|coup|revolution|uprising|rally|\btrial\b|legislative|parliament|inauguration|state visit)/],
    ['place',    /(\bcity\b|\btown\b|village|township|municipality|county|settlement|neighbo|borough|hamlet|unincorporated|census-designated|suburb|ghost town)/],
    ['culture',  /(festival|award|ceremony|contest|competition|championship|olympic|\bgames\b|tournament|grand prix|\brace\b|\bmatch\b|sport|season|\bcup\b|concert|music|film|exhibition|expo|world's fair|\bfair\b|\bshow\b|parade|marathon|edition|\bleague\b|\bfinal\b|playoff|bowl game|tour\b)/],
    ['building', /(building|church|cathedral|chapel|parish|school|college|university|academy|seminary|hospital|museum|library|bridge|station|stadium|arena|tower|house|\bhall\b|theat|cinema|hotel|lighthouse|factory|\bmill\b|\bmine\b|structure|venue|\bpark\b|cemetery|monument|memorial|\bdam\b|airport|courthouse|prison|\bfort\b|castle|temple|mosque|synagogue|store|\bmall\b|office|skyscraper|\bplant\b|radio|television|\btv\b|newspaper|magazine|company|business|brewery|winery|distillery|bank|restaurant|organization|organisation|institution|\bclub\b|\bteam\b|society|association|corporation|enterprise|nonprofit|charity|foundation|congregation|diocese|camp|zoo|garden|golf|historic district|historic site|farm|ranch|marina|harbor|port\b|canal|railway|railroad|highway|road|trail)/]
  ];
  function classify(typeLabel) {
    const t = (typeLabel || '').toLowerCase();
    if (!t) return 'other';
    for (const [key, re] of RULES) if (re.test(t)) return key;
    return 'other';
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function runQuery(query, log) {
    let timeouts = 0;
    for (let attempt = 1; attempt <= 5; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 300000);
      let wait = 15000 * attempt;
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json' },
          body: 'query=' + encodeURIComponent(query),
          signal: ctrl.signal
        });
        const text = await res.text();
        let json = null; try { json = JSON.parse(text); } catch {}
        if (json && json.results) return json.results.bindings;
        const msg = (json && json.exception) || ('HTTP ' + res.status + ' ' + text.slice(0, 200));
        // QLever answers 429 both for "over your time budget" and for "this query took too long"
        const retryIn = /retry in (\d+)s/i.exec(msg);
        if (retryIn) wait = (+retryIn[1] + 5) * 1000;
        else if (/timed out/i.test(msg)) { timeouts++; wait = 60000; }
        throw new Error(msg.slice(0, 160));
      } catch (err) {
        log(`  attempt ${attempt} failed: ${err.message}`);
        if (attempt === 5 || timeouts >= 2) throw err;     // a query that times out twice won't succeed on a third try
        await sleep(wait);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  const yearOf = s => { const m = /^(-?\d+)-/.exec(s || ''); return m ? parseInt(m[1], 10) : null; };
  function pointOf(s) {
    if (!s || s.trim().startsWith('<')) return null; // coordinates on the Moon, Mars, …
    const m = /point\(\s*([-\d.eE]+)\s+([-\d.eE]+)\s*\)/i.exec(s);
    if (!m) return null;
    const lon = +m[1], lat = +m[2];
    return (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) ? { lat, lon } : null;
  }
  const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

  // Time buckets: coarse for ancient times, fine for recent decades.
  function bucketOf(y) {
    if (y < -500) return Math.floor(y / 500) * 500;
    if (y < 1000) return Math.floor(y / 100) * 100;
    if (y < 1500) return Math.floor(y / 50) * 50;
    if (y < 1800) return Math.floor(y / 25) * 25;
    return Math.floor(y / 10) * 10;
  }
  function bucketEnd(start) {
    if (start < -500) return start + 500;
    if (start < 1000) return start + 100;
    if (start < 1500) return start + 50;
    if (start < 1800) return start + 25;
    return start + 10;
  }

  async function build({ log = console.log, only = null, previous = null } = {}) {
    const thisYear = new Date().getFullYear();
    const seen = new Set();
    const types = [], typeIdx = new Map();
    const rows = [];
    const counts = {};
    const failed = [];
    const pauseMs = typeof process !== 'undefined' && process.env && process.env.CI ? 30000 : 8000;
    for (const region of REGIONS) if (region.prepare) {
      try { region.countries = await region.prepare(q => runQuery(q, log)); log(`${region.name}: ${region.countries.length} countries`); }
      catch (err) { log(`${region.name}: could not list countries (${err.message}); skipping this region`); region.skip = true; }
      await sleep(pauseMs);
    }
    for (let ci = 0; ci < CATEGORIES.length; ci++) {
      const cat = CATEGORIES[ci];
      if (cat.kind === 'derived') continue;
      if (only && !only.includes(cat.key)) continue;
      log(`Querying ${cat.name}…`);
      const t0 = Date.now();
      let bindings;
      try {
        bindings = [];
        if (!cat.regionOnly) {
          if (cat.slices) {
            for (const sl of cat.slices) {
              const part = await runQuery(queryFor(cat, { slice: sl }), log);
              log(`  ${sl[0]}–${sl[1]}: ${part.length} rows`);
              bindings.push(...part);
              await sleep(pauseMs);
            }
          } else bindings.push(...await runQuery(queryFor(cat), log));
        }
        // the deep regional pass (worldwide rows come first, so they win any duplicates)
        for (const region of REGIONS) {
          if (region.skip) continue;
          if (cat.regionOnly && cat.key !== region.key) continue;
          if (region.only && !region.only.includes(cat.key)) continue;
          const slices = cat.regionSlices || (region.slices && cat.kind !== 'people' ? region.slices : null) || (region.slices && cat.slices) || [null];
          for (const sl of slices) {
            await sleep(pauseMs);
            const what = `${region.name}${sl ? ' ' + sl.join('–') : ''}`;
            try {
              const part = await runQuery(queryFor(cat, { region, slice: sl }), log);
              log(`  ${what}: ${part.length} rows`);
              bindings.push(...part);
            } catch (err) {
              log(`  ${what} failed: ${err.message}; keeping earlier data for this category`);
              if (!failed.includes(cat.key)) failed.push(cat.key);
            }
          }
        }
      }
      catch (err) { log(`  FAILED: ${err.message}`); counts[cat.key] = 'failed'; failed.push(cat.key); await sleep(pauseMs); continue; }
      let kept = 0;
      for (const b of bindings) {
        const qid = b.item && b.item.value.split('/').pop();
        if (!qid || seen.has(qid)) continue;
        const y = yearOf(b.d && b.d.value);
        const p = pointOf(b.c && b.c.value);
        let label = b.l && b.l.value;
        if (cat.kind === 'people' && b.a && b.a.value) label = decodeURIComponent(b.a.value.split('/wiki/')[1] || '').replace(/_/g, ' ') || label;
        if (y === null || !p || !label || y < -3000 || y > thisYear || /^Q\d+$/.test(label)) continue;
        seen.add(qid);
        const tname = (b.t && b.t.value) || '';
        if (!typeIdx.has(tname)) { typeIdx.set(tname, types.length); types.push(tname); }
        let art = 0;
        if (b.a && b.a.value) {
          const title = decodeURIComponent(b.a.value.split('/wiki/')[1] || '').replace(/_/g, ' ');
          art = title === label ? 1 : title;
        }
        const sl = +(b.s ? b.s.value : 0);
        let rci = ci, tier = sl >= (cat.minLinks ?? 0) ? 0 : 1;
        if (cat.kind === 'other' || cat.kind === 'any') {
          const target = CATEGORIES.find(c => c.key === classify(tname));
          rci = CATEGORIES.indexOf(target);
          // obscure local entries only show when zoomed in, like other deep pins
          if (cat.kind === 'any' && sl < (target.minLinks ?? 8)) tier = 1;
        }
        rows.push([+qid.slice(1), label, y, round(p.lat, 4), round(p.lon, 4), rci, typeIdx.get(tname), sl, art, tier]);
        kept++;
      }
      counts[cat.key] = kept;
      log(`  ${kept} kept of ${bindings.length} rows in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      await sleep(pauseMs); // be polite to the service
    }
    // categories that failed this time keep their rows from the previous build
    if (previous && failed.length) {
      for (const key of failed) {
        const ci = CATEGORIES.findIndex(c => c.key === key);
        const oldCi = previous.manifest.categories.findIndex(c => c.key === key);
        if (oldCi < 0) continue;
        let n = 0;
        for (const r of previous.rows) {
          if (r[5] !== oldCi || seen.has('Q' + r[0])) continue;
          const tgt = key === 'michigan' || key === 'other' ? CATEGORIES.indexOf(CATEGORIES.find(c => c.key === classify(previous.manifest.types[r[6]]))) : ci;
          const tname = previous.manifest.types[r[6]] || '';
          if (!typeIdx.has(tname)) { typeIdx.set(tname, types.length); types.push(tname); }
          seen.add('Q' + r[0]);
          rows.push([r[0], r[1], r[2], r[3], r[4], tgt, typeIdx.get(tname), r[7], r[8], r[9] || 0]);
          n++;
        }
        counts[key] = (typeof counts[key] === 'number' ? counts[key] + ' + ' : '') + `${n} kept from previous build`;
        log(`  ${CATEGORIES[ci].name}: kept ${n} rows from the previous build`);
      }
    }
    // If a catch-all query failed, its rows were spread over many kinds last time. Every regular kind
    // was re-queried, so anything from the previous build that didn't come back this time is restored.
    if (previous && failed.some(k => k === 'other' || k === 'michigan')) {
      let n = 0;
      for (const r of previous.rows) {
        if (seen.has('Q' + r[0])) continue;
        const key = previous.manifest.categories[r[5]] && previous.manifest.categories[r[5]].key;
        const target = CATEGORIES.find(c => c.key === key && c.kind !== 'any') || CATEGORIES.find(c => c.key === classify(previous.manifest.types[r[6]]));
        const tname = previous.manifest.types[r[6]] || '';
        if (!typeIdx.has(tname)) { typeIdx.set(tname, types.length); types.push(tname); }
        seen.add('Q' + r[0]);
        rows.push([r[0], r[1], r[2], r[3], r[4], CATEGORIES.indexOf(target), typeIdx.get(tname), r[7], r[8], r[9] || 0]);
        n++;
      }
      log(`  restored ${n} more rows from the previous build (catch-all query failed)`);
    }
    // final counts by kind (catch-all rows were sorted into other kinds)
    const finalCounts = {};
    for (const r of rows) { const k = CATEGORIES[r[5]].key; finalCounts[k] = (finalCounts[k] || 0) + 1; }
    for (const k of Object.keys(counts)) if (typeof counts[k] !== 'number') finalCounts[k + ' (query)'] = counts[k];
    // group into buckets (core and deep separately), most notable first within each bucket
    const buckets = new Map();
    for (const r of rows) {
      const k = bucketOf(r[2]);
      if (!buckets.has(k)) buckets.set(k, [[], []]);
      buckets.get(k)[r[9] ? 1 : 0].push(r.slice(0, 9));
    }
    const files = [];
    for (const [start, [core, deep]] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
      core.sort((a, b) => b[7] - a[7]); deep.sort((a, b) => b[7] - a[7]);
      files.push({ from: start, to: bucketEnd(start), file: `e/${start}.json`, count: core.length, rows: core,
                   deepFile: `x/${start}.json`, deepCount: deep.length, deepRows: deep });
    }
    const manifest = {
      built: new Date().toISOString(),
      source: 'Wikidata via QLever',
      total: rows.length,
      deepTotal: rows.filter(r => r[9]).length,
      counts: finalCounts,
      categories: CATEGORIES.map(c => ({ key: c.key, name: c.name })),
      types,
      columns: ['qid', 'label', 'year', 'lat', 'lon', 'category', 'type', 'sitelinks', 'article (1 = same as label)'],
      buckets: files.map(f => ({ from: f.from, to: f.to, file: f.file, count: f.count, deepFile: f.deepFile, deepCount: f.deepCount }))
    };
    return { manifest, files, failed };
  }

  const api = { CATEGORIES, REGION, REGIONS, classify, queryFor, runQuery, build, bucketOf, bucketEnd };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HMBuild = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
