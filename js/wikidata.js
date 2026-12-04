// Live events from Wikidata (the open database behind Wikipedia).
// Two queries:
//   notable(y0, y1)        - worldwide, well-known battles, disasters, treaties, city foundings…
//   inBox(bounds, y0, y1)  - when zoomed in: anything in view with a date (events, buildings, foundings)
// Results are cached so moving back and forth doesn't re-ask the server.
(function(){
  const ENDPOINT = 'https://query.wikidata.org/sparql';
  const cache = new Map();

  // Wikidata classes for the worldwide layer -> friendly type names
  const CLASSES = {
    Q178561:'Battle', Q188055:'Siege', Q645883:'Military operation', Q3199915:'Massacre',
    Q7944:'Earthquake', Q7692360:'Volcanic eruption', Q8068:'Flood', Q8065:'Natural disaster',
    Q3839081:'Disaster', Q168983:'Fire', Q852190:'Shipwreck', Q2223653:'Attack',
    Q124757:'Riot', Q10931:'Revolution', Q175331:'Demonstration', Q131569:'Treaty'
  };
  const PROP_TYPE = {P585:'Event', P580:'Began', P571:'Founded / built'};

  function yearOf(s){ const m = /^(-?\d+)-/.exec(s); return m ? parseInt(m[1], 10) : null; }
  function pointOf(s){ const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(s); return m ? {lon:+m[1], lat:+m[2]} : null; }

  // fetch with a time limit, retrying once on overload or network trouble
  async function fetchJSON(url, signal, ms){
    for (let attempt = 0; attempt < 2; attempt++){
      const ctrl = new AbortController();
      const onAbort = () => ctrl.abort();
      if (signal){ if (signal.aborted) throw new DOMException('Aborted', 'AbortError'); signal.addEventListener('abort', onAbort, {once:true}); }
      const timer = setTimeout(() => ctrl.abort(), ms);
      try {
        const res = await fetch(url, {headers:{Accept:'application/sparql-results+json'}, signal: ctrl.signal});
        if (res.status === 429 || res.status >= 500){
          if (attempt === 0){ await new Promise(r => setTimeout(r, res.status === 429 ? 4000 : 1500)); continue; }
          throw new Error('Wikidata is busy (' + res.status + ')');
        }
        if (!res.ok) throw new Error('Wikidata answered ' + res.status);
        return await res.json();
      } catch (err){
        if (signal && signal.aborted) throw new DOMException('Aborted', 'AbortError');
        if (attempt === 0 && err.name !== 'AbortError'){ await new Promise(r => setTimeout(r, 1500)); continue; }
        if (err.name === 'AbortError') throw new Error('Wikidata took too long to answer');
        throw err;
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onAbort);
      }
    }
  }

  async function run(query, signal){
    if (cache.has(query)) return cache.get(query);
    const url = ENDPOINT + '?format=json&query=' + encodeURIComponent(query);
    const json = await fetchJSON(url, signal, 30000);
    const rows = json.results.bindings;
    // one entry per item: keep the earliest date, prefer an exact event date
    const byId = new Map();
    for (const r of rows){
      if (!r.item || !r.coord || !r.date) continue;
      const qid = r.item.value.split('/').pop();
      const p = pointOf(r.coord.value); const y = yearOf(r.date.value);
      if (!p || y === null) continue;
      const prop = r.prop ? r.prop.value.split('/').pop() : null;
      const cls = r.class ? r.class.value.split('/').pop() : null;
      const prev = byId.get(qid);
      if (prev && prev.y <= y) continue;
      byId.set(qid, {
        id: 'wd-' + qid, qid, t: r.itemLabel ? r.itemLabel.value : qid, y,
        lat: p.lat, lon: p.lon, trust: 'wiki',
        type: (cls === 'Q515' && 'City founded') || (cls && CLASSES[cls]) || (prop && PROP_TYPE[prop]) || 'Event',
        sl: r.sl ? +r.sl.value : 0,
        article: r.article ? r.article.value : null
      });
    }
    // drop items whose label is just the Q-number (no English name)
    const out = [...byId.values()].filter(e => !/^Q\d+$/.test(e.t));
    cache.set(query, out);
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    return out;
  }

  const ARTICLE = `OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }`;

  function notable(y0, y1, signal){
    const values = Object.keys(CLASSES).map(q => 'wd:' + q).join(' ');
    const q = `SELECT ?item ?itemLabel ?coord ?date ?class ?sl ?article WHERE {
      { VALUES ?class { ${values} }
        ?item wdt:P31 ?class ; wdt:P625 ?coord ; wikibase:sitelinks ?sl .
        ?item wdt:P585|wdt:P580 ?date .
        FILTER(?sl >= 6) }
      UNION
      { VALUES ?class { wd:Q515 }
        ?item wdt:P31 ?class ; wdt:P625 ?coord ; wdt:P571 ?date ; wikibase:sitelinks ?sl .
        FILTER(?sl >= 40) }
      FILTER(YEAR(?date) >= ${y0} && YEAR(?date) <= ${y1})
      ${ARTICLE}
    } ORDER BY DESC(?sl) LIMIT 600`;
    return run(q, signal);
  }

  function inBox(b, y0, y1, signal){
    const f = n => n.toFixed(3);
    const q = `SELECT ?item ?itemLabel ?coord ?date ?prop ?sl ?article WHERE {
      SERVICE wikibase:box {
        ?item wdt:P625 ?coord .
        bd:serviceParam wikibase:cornerSouthWest "Point(${f(b.w)} ${f(b.s)})"^^geo:wktLiteral .
        bd:serviceParam wikibase:cornerNorthEast "Point(${f(b.e)} ${f(b.n)})"^^geo:wktLiteral .
      }
      VALUES ?prop { wdt:P585 wdt:P580 wdt:P571 }
      ?item ?prop ?date ; wikibase:sitelinks ?sl .
      FILTER(?sl >= 1 && YEAR(?date) >= ${y0} && YEAR(?date) <= ${y1})
      ${ARTICLE}
    } ORDER BY DESC(?sl) LIMIT 500`;
    return run(q, signal);
  }

  // Short summary + picture from Wikipedia for the side panel
  async function summary(articleUrl){
    if (!articleUrl) return null;
    const title = decodeURIComponent(articleUrl.split('/wiki/')[1] || '');
    if (!title) return null;
    const key = 'sum:' + title;
    if (cache.has(key)) return cache.get(key);
    const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 10000);
    const res = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title), {signal: ctrl.signal}).finally(() => clearTimeout(tm));
    if (!res.ok) return null;
    const j = await res.json();
    const out = {text: j.extract || '', img: j.thumbnail ? j.thumbnail.source : null};
    cache.set(key, out);
    return out;
  }

  window.Wikidata = {notable, inBox, summary};
})();
