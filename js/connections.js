// Connections: how a person, battle, place or event links to others on the map.
// Two sources, merged:
//   1. Wikidata's links (born in, died in, fought in, part of, commanded by, studied at, …)
//   2. Wikipedia infoboxes (a general's list of battles, a battle's list of commanders)
(function(){
  'use strict';
  const WDQS = 'https://query.wikidata.org/sparql?format=json&query=';
  const WP = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&';

  // relationship names, from the selected item's point of view
  const OUT = {
    P19:'Born', P20:'Died', P119:'Buried', P551:'Lived', P69:'Studied at', P108:'Worked for', P937:'Worked in',
    P607:'Fought in', P1344:'Took part in', P793:'Key event', P26:'Spouse', P22:'Father', P25:'Mother', P40:'Child',
    P3373:'Sibling', P1038:'Relative', P361:'Part of', P276:'Location', P84:'Architect', P170:'Made by', P112:'Founded by',
    P710:'Participant', P1427:'Started at', P1444:'Destination', P737:'Influenced by', P1066:'Student of', P802:'Teacher of',
    P184:'Doctoral advisor', P185:'Doctoral student', P54:'Played for', P1056:'Product', P740:'Formed in', P159:'Headquarters'
  };
  const IN = {
    P607:'Fought here', P1344:'Took part', P710:'Took part', P793:'Key event of', P361:'Includes', P84:'Designed by',
    P170:'Made', P112:'Founded', P19:'Born here', P20:'Died here', P119:'Buried here', P551:'Lived here', P737:'Influenced'
  };
  const props = o => Object.keys(o).map(p => 'wdt:' + p).join(' ');

  const cache = new Map();
  const yearOf = s => { const m = /^(-?\d+)-/.exec(s || ''); return m ? parseInt(m[1], 10) : null; };
  const pointOf = s => { const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/i.exec(s || ''); return m ? {lon:+m[1], lat:+m[2]} : null; };

  async function getJSON(url, ms){
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 15000);
    try { const r = await fetch(url, {signal: c.signal}); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }

  // ---- 1. Wikidata links ------------------------------------------------------
  function graphQuery(qid){
    return `SELECT ?dir ?p ?v ?vLabel ?coord ?evdate ?born ?human ?sl ?art WHERE {
  { BIND("out" AS ?dir) VALUES ?p { ${props(OUT)} } wd:${qid} ?p ?v . }
  UNION { BIND("in" AS ?dir) VALUES ?p { ${props(IN)} } ?v ?p wd:${qid} . }
  UNION { BIND("out" AS ?dir) BIND(wdt:P4791 AS ?p) wd:${qid} p:P710 ?st . ?st pq:P4791 ?v . }
  UNION { BIND("in" AS ?dir) BIND(wdt:P4791 AS ?p) ?v p:P710 ?st . ?st pq:P4791 wd:${qid} . }
  UNION { BIND("self" AS ?dir) BIND(wdt:P570 AS ?p) wd:${qid} wdt:P570 ?evdate . wd:${qid} wdt:P20 ?v . }
  FILTER(isIRI(?v))
  OPTIONAL { ?v wdt:P625 ?c1 }
  OPTIONAL { ?v wdt:P31 wd:Q5 . BIND(1 AS ?human) OPTIONAL { ?v wdt:P19 ?bp . ?bp wdt:P625 ?c2 } OPTIONAL { ?v wdt:P569 ?born } }
  BIND(COALESCE(?c1, ?c2) AS ?coord)
  OPTIONAL { ?v wdt:P585|wdt:P580 ?evdate }
  OPTIONAL { ?v wikibase:sitelinks ?sl }
  OPTIONAL { ?art schema:about ?v ; schema:isPartOf <https://en.wikipedia.org/> . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} ORDER BY DESC(?sl) LIMIT 600`;
  }

  // Wikidata facts for a list of items (used for infobox links)
  function describeQuery(qids){
    return `SELECT ?v ?vLabel ?coord ?evdate ?born ?human ?sl ?art WHERE {
  VALUES ?v { ${qids.map(q => 'wd:' + q).join(' ')} }
  OPTIONAL { ?v wdt:P625 ?c1 }
  OPTIONAL { ?v wdt:P31 wd:Q5 . BIND(1 AS ?human) OPTIONAL { ?v wdt:P19 ?bp . ?bp wdt:P625 ?c2 } OPTIONAL { ?v wdt:P569 ?born } }
  BIND(COALESCE(?c1, ?c2) AS ?coord)
  OPTIONAL { ?v wdt:P585|wdt:P580 ?evdate }
  OPTIONAL { ?v wikibase:sitelinks ?sl }
  OPTIONAL { ?art schema:about ?v ; schema:isPartOf <https://en.wikipedia.org/> . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
  }

  function linkFrom(b, rel, dir){
    const qid = b.v.value.split('/').pop();
    const p = pointOf(b.coord && b.coord.value);
    const human = !!b.human;
    return {
      qid, t: b.vLabel ? b.vLabel.value : qid, rel, dir, human,
      lat: p ? p.lat : null, lon: p ? p.lon : null,
      y: yearOf(b.evdate && b.evdate.value) ?? (human ? yearOf(b.born && b.born.value) : null),
      sl: b.sl ? +b.sl.value : 0,
      article: b.art ? b.art.value : null
    };
  }

  // ---- 2. Wikipedia infobox links ------------------------------------------------
  const field = (text, name) => {
    const re = new RegExp('\\n\\s*\\|\\s*' + name + '\\s*=([\\s\\S]*?)(?=\\n\\s*\\|\\s*[a-z_0-9 ]+\\s*=|\\n\\}\\})', 'i');
    const m = re.exec(text); return m ? m[1] : '';
  };
  const wikiLinks = s => [...s.matchAll(/\[\[([^\]|#]+)(?:[^\]]*)\]\]/g)].map(m => m[1].trim())
    .filter(t => !/^(File|Image|Category):/i.test(t));

  async function infoboxLinks(articleUrl){
    const title = decodeURIComponent((articleUrl || '').split('/wiki/')[1] || '').replace(/_/g, ' ');
    if (!title) return [];
    const j = await getJSON(WP + 'action=parse&prop=wikitext&section=0&redirects=1&page=' + encodeURIComponent(title));
    const text = j.parse ? j.parse.wikitext : '';
    if (!text) return [];
    const found = [];
    for (const t of wikiLinks(field(text, 'battles'))) found.push([t, 'Fought in']);
    for (let i = 1; i <= 4; i++) for (const t of wikiLinks(field(text, 'commander' + i))) found.push([t, 'Commander']);
    if (!found.length) return [];
    // titles -> Wikidata ids (following redirects), 50 at a time
    const titles = [...new Set(found.map(f => f[0]))].slice(0, 100);
    const idOf = new Map();
    for (let i = 0; i < titles.length; i += 50){
      const q = await getJSON(WP + 'action=query&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=' + encodeURIComponent(titles.slice(i, i + 50).join('|')));
      const norm = new Map();
      for (const n of (q.query.normalized || [])) norm.set(n.from, n.to);
      for (const r of (q.query.redirects || [])) norm.set(r.from, r.to);
      const byTitle = new Map((q.query.pages || []).filter(p => p.pageprops && p.pageprops.wikibase_item).map(p => [p.title, p.pageprops.wikibase_item]));
      for (const t of titles.slice(i, i + 50)){ let k = t; for (let n = 0; n < 3 && norm.has(k); n++) k = norm.get(k); if (byTitle.has(k)) idOf.set(t, byTitle.get(k)); }
    }
    const qids = [...new Set([...idOf.values()])];
    if (!qids.length) return [];
    const d = await getJSON(WDQS + encodeURIComponent(describeQuery(qids)));
    const facts = new Map();
    for (const b of d.results.bindings){ const k = b.v.value.split('/').pop(); if (!facts.has(k)) facts.set(k, b); }
    const out = [];
    for (const [t, rel] of found){
      const qid = idOf.get(t); const b = qid && facts.get(qid);
      if (b) out.push(linkFrom(b, rel, 'out'));
    }
    return out;
  }

  // ---- merge both sources ---------------------------------------------------------
  async function load(e){
    if (!e.qid) return {links: [], death: null};
    if (cache.has(e.qid)) return cache.get(e.qid);
    const [graph, infobox] = await Promise.allSettled([
      getJSON(WDQS + encodeURIComponent(graphQuery(e.qid)), 20000),
      e.article ? infoboxLinks(e.article) : Promise.resolve([])
    ]);
    const links = [], seen = new Set();
    let death = null;
    const add = l => {
      if (l.qid === e.qid || seen.has(l.qid)) return;           // one entry per connected item
      if (/^Q\d+$/.test(l.t)){                                   // no English name: use the Wikipedia title, else skip
        const t = l.article ? decodeURIComponent(l.article.split('/wiki/')[1] || '').replace(/_/g, ' ') : '';
        if (!t) return; l.t = t;
      }
      seen.add(l.qid); links.push(l);
    };
    if (graph.status === 'fulfilled'){
      const rows = graph.value.results.bindings.slice().sort((a, b) => (a.dir.value === 'in') - (b.dir.value === 'in'));
      for (const b of rows){
        const pid = b.p.value.split('/').pop(), dir = b.dir.value;
        if (dir === 'self'){ const p = pointOf(b.coord && b.coord.value); if (p) death = {y: yearOf(b.evdate && b.evdate.value), lat: p.lat, lon: p.lon, t: b.vLabel ? b.vLabel.value : ''}; continue; }
        const rel = pid === 'P4791' ? (dir === 'out' ? 'Commander' : 'Commanded') : (dir === 'out' ? OUT[pid] : IN[pid]);
        if (rel) add(linkFrom(b, rel, dir));
      }
    }
    if (infobox.status === 'fulfilled') for (const l of infobox.value) add(l);
    // a battle listed both as "Fought in" (infobox) and "Commanded" (Wikidata) only needs one line
    const result = {links, death, ok: graph.status === 'fulfilled' || infobox.status === 'fulfilled'};
    cache.set(e.qid, result);
    return result;
  }

  window.Connections = {load};
})();
