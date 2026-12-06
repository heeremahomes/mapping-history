// Exploring: search by name, Surprise me, guided tours, and the picture gallery.
(function(){
  'use strict';
  const H = window.HM; if (!H) return;
  const $ = id => document.getElementById(id);
  const esc = H.esc;
  const WDQS = 'https://query.wikidata.org/sparql?format=json&query=';

  async function getJSON(url, ms){
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 10000);
    try { const r = await fetch(url, {signal: c.signal}); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  const yearOf = s => { const m = /^(-?\d+)-/.exec(s || ''); return m ? parseInt(m[1], 10) : null; };
  const pointOf = s => { const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/i.exec(s || ''); return m ? {lon:+m[1], lat:+m[2]} : null; };

  // Where and when for a list of Wikidata items (people are placed at their birthplace)
  async function describe(qids){
    if (!qids.length) return [];
    const q = `SELECT ?v ?vLabel ?coord ?evdate ?born ?human ?sl ?art WHERE {
      VALUES ?v { ${qids.map(x => 'wd:' + x).join(' ')} }
      OPTIONAL { ?v wdt:P625 ?c1 }
      OPTIONAL { ?v wdt:P31 wd:Q5 . BIND(1 AS ?human) OPTIONAL { ?v wdt:P19 ?bp . ?bp wdt:P625 ?c2 } OPTIONAL { ?v wdt:P569 ?born } }
      BIND(COALESCE(?c1, ?c2) AS ?coord)
      OPTIONAL { ?v wdt:P585|wdt:P580|wdt:P571 ?evdate }
      OPTIONAL { ?v wikibase:sitelinks ?sl }
      OPTIONAL { ?art schema:about ?v ; schema:isPartOf <https://en.wikipedia.org/> . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`;
    const j = await getJSON(WDQS + encodeURIComponent(q), 12000);
    const out = new Map();
    for (const b of j.results.bindings){
      const qid = b.v.value.split('/').pop(); if (out.has(qid)) continue;
      const p = pointOf(b.coord && b.coord.value); if (!p) continue;
      const human = !!b.human;
      const y = human ? yearOf(b.born && b.born.value) : yearOf(b.evdate && b.evdate.value);
      out.set(qid, {qid, t: b.vLabel ? b.vLabel.value : qid, lat: p.lat, lon: p.lon, y, human, sl: b.sl ? +b.sl.value : 0,
        article: b.art ? b.art.value : null, rel: human ? 'Born' : 'Search'});
    }
    return qids.map(q => out.get(q)).filter(Boolean);
  }

  // ---- search by name ---------------------------------------------------------
  const box = $('searchBox'), form = $('searchForm');
  box.placeholder = 'Search people, events or places';
  const drop = document.createElement('div'); drop.className = 'sdrop'; drop.id = 'sdrop'; drop.hidden = true;
  form.appendChild(drop);
  let results = [], sTimer = null, sReq = 0;

  function render(){
    if (!results.length){ drop.hidden = true; return; }
    let last = '';
    drop.innerHTML = results.map((r, i) => {
      const head = r.group !== last ? `<div class="sgroup">${esc(r.group)}</div>` : ''; last = r.group;
      return head + `<button type="button" class="sres" data-i="${i}"><span class="sy">${r.y != null ? esc(H.fmtY(r.y)) : ''}</span><span class="st">${esc(r.t)}</span><span class="sd">${esc(r.sub || '')}</span></button>`;
    }).join('');
    drop.hidden = false;
  }
  function choose(r){
    drop.hidden = true; box.blur();
    if (!r) return;
    if (r.kind === 'local') H.select(r.id, true);
    else if (r.kind === 'wd'){ if (r.item.y == null) r.item.y = H.year; H.open(r.item); }
    else if (r.kind === 'place') H.map.fitBounds(r.box, {maxZoom: 12, padding: 40});
  }
  drop.addEventListener('click', ev => { const b = ev.target.closest('.sres'); if (b) choose(results[+b.dataset.i]); });
  document.addEventListener('click', ev => { if (!form.contains(ev.target)) drop.hidden = true; });
  box.addEventListener('keydown', ev => { if (ev.key === 'Escape'){ drop.hidden = true; } });
  form.onsubmit = ev => { ev.preventDefault(); if (results.length) choose(results[0]); else search(box.value, true); };

  box.addEventListener('input', () => { clearTimeout(sTimer); sTimer = setTimeout(() => search(box.value), 280); });
  async function search(q, pickFirst){
    q = q.trim(); const my = ++sReq;
    if (q.length < 2){ results = []; render(); return; }
    const ql = q.toLowerCase();
    // 1. already on the map (loaded years, our own entries and journeys)
    const local = [];
    for (const e of H.allEvents()){ if (e.t && e.t.toLowerCase().includes(ql)) local.push(e); }
    local.sort((a, b) => (b.trust !== 'wiki') - (a.trust !== 'wiki') || (b.sl || 0) - (a.sl || 0));
    results = local.slice(0, 5).map(e => ({kind:'local', group:'On the map now', id: e.id, t: e.t, y: e.y, sub: e.type}));
    render();
    // 2. anywhere in history (Wikidata), and 3. places
    const [wd, pl] = await Promise.allSettled([
      getJSON('https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*&language=en&uselang=en&type=item&limit=8&search=' + encodeURIComponent(q)),
      getJSON('https://photon.komoot.io/api/?limit=3&q=' + encodeURIComponent(q))
    ]);
    if (my !== sReq) return;
    let more = [];
    if (wd.status === 'fulfilled'){
      const hits = (wd.value.search || []).filter(h => !local.some(e => e.qid === h.id));
      try {
        const desc = new Map((await describe(hits.map(h => h.id))).map(d => [d.qid, d]));
        if (my !== sReq) return;
        for (const h of hits){ const d = desc.get(h.id); if (d) more.push({kind:'wd', group:'In history', item: d, t: d.t, y: d.y, sub: h.description || ''}); }
      } catch {}
    }
    const places = pl.status === 'fulfilled' ? (pl.value.features || []).map(f => {
      const p = f.properties, [lon, lat] = f.geometry.coordinates;
      const bx = p.extent ? [[p.extent[0], p.extent[3]], [p.extent[2], p.extent[1]]] : [[lon - .05, lat - .05], [lon + .05, lat + .05]];
      return {kind:'place', group:'Places', t: p.name, sub: [p.state, p.country].filter(Boolean).join(', '), box: bx};
    }) : [];
    results = results.concat(more.slice(0, 6), places);
    render();
    if (pickFirst && results.length) choose(results[0]);
  }

  // ---- Surprise me -------------------------------------------------------------
  const top = document.querySelector('.top');
  const tools = document.createElement('div'); tools.className = 'tools';
  tools.innerHTML = '<button type="button" id="surpriseBtn">Surprise me</button><button type="button" id="toursBtn">Tours</button>';
  top.insertBefore(tools, $('legend'));

  async function surprise(){
    const btn = $('surpriseBtn'); btn.disabled = true; btn.textContent = 'Finding…';
    try {
      let pick = null;
      if (Math.random() < 0.25){
        // one of our own hand-checked entries or journeys
        const ours = window.CURATED.filter(e => e.trust === 'ok');
        const e = ours[Math.floor(Math.random() * ours.length)];
        H.setYear(e.y); H.map.flyTo({center: [e.lon, e.lat], zoom: e.route ? 4 : 9, duration: 2500});
        setTimeout(() => H.select(e.id, false), 2600);
        return;
      }
      const m = await Dataset.loadManifest();
      const buckets = m.buckets.filter(b => b.from >= -800 && b.count);
      const total = buckets.reduce((s, b) => s + Math.sqrt(b.count), 0);
      for (let tries = 0; tries < 4 && !pick; tries++){
        let r = Math.random() * total, b = buckets[0];
        for (const x of buckets){ r -= Math.sqrt(x.count); if (r <= 0){ b = x; break; } }
        const list = (await Dataset.range(b.from, b.to - 1, false)).filter(e => e.article && (e.sl || 0) >= 12 && e.cat !== 'place');
        if (list.length) pick = list[Math.floor(Math.random() * list.length)];
      }
      if (!pick) return;
      H.setYear(pick.y);
      H.map.flyTo({center: [pick.lon, pick.lat], zoom: 6, duration: 2500});
      setTimeout(() => H.open({qid: pick.qid, t: pick.t, y: pick.y, lat: pick.lat, lon: pick.lon, human: pick.cat === 'people', rel: pick.type, article: pick.article, sl: pick.sl, cat: pick.cat}), 2600);
    } catch (err){ console.warn('Surprise:', err); H.status('Couldn’t pick a surprise just now.'); }
    finally { setTimeout(() => { btn.disabled = false; btn.textContent = 'Surprise me'; }, 2600); }
  }
  $('surpriseBtn').onclick = surprise;

  // ---- guided tours -------------------------------------------------------------
  const card = document.createElement('div'); card.className = 'tourcard'; card.id = 'tourcard'; card.hidden = true;
  document.querySelector('.mapwrap').appendChild(card);
  let tour = null, step = 0;

  function listTours(){
    $('panel').innerHTML = `<button class="ghost" id="tbBack">← Events in view</button><h2 style="font-size:24px;margin-top:12px">Guided tours</h2>
      <p class="tiny">The map and timeline move for you, stop by stop.</p>
      ${(window.TOURS || []).map(t => `<div class="tourlist"><h3>${esc(t.t)}</h3><p>${esc(t.d)}</p><p class="tiny">${t.stops.length} stops</p>
        <button class="primary" data-tour="${esc(t.id)}">Start tour</button></div>`).join('')}`;
    $('tbBack').onclick = () => H.select('__none__');
    $('panel').querySelectorAll('[data-tour]').forEach(b => b.onclick = () => start(b.dataset.tour));
  }
  $('toursBtn').onclick = listTours;

  function start(id){
    tour = (window.TOURS || []).find(t => t.id === id); if (!tour) return;
    step = 0; H.showSteps(tour.stops.map(s => ({lon: s.lon, lat: s.lat, label: `${H.fmtY(s.y)} ${s.t}`}))); go();
  }
  function go(){
    const s = tour.stops[step];
    H.setYear(s.y);
    H.map.flyTo({center: [s.lon, s.lat], zoom: s.z || 7, duration: 2200});
    card.innerHTML = `<div class="tc-head"><span>${esc(tour.t)}</span><span class="tc-n">${step + 1} / ${tour.stops.length}</span><button class="tc-x" aria-label="End tour">×</button></div>
      <h3>${esc(s.t)}</h3><p>${esc(s.text)}</p>
      <div class="tc-btns"><button class="ghost" id="tcPrev" ${step === 0 ? 'disabled' : ''}>Back</button>
      ${s.open ? '<button class="ghost" id="tcMore">More about this</button>' : ''}
      <button class="primary" id="tcNext">${step === tour.stops.length - 1 ? 'Finish' : 'Next'}</button></div>
      ${step === tour.stops.length - 1 ? `<p class="tiny">Sources: ${tour.src.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ')}</p>` : ''}`;
    card.hidden = false;
    card.querySelector('.tc-x').onclick = end;
    $('tcPrev').onclick = () => { if (step > 0){ step--; go(); } };
    $('tcNext').onclick = () => { if (step < tour.stops.length - 1){ step++; go(); } else end(); };
    if ($('tcMore')) $('tcMore').onclick = () => H.select(s.open, false);
  }
  function end(){ card.hidden = true; tour = null; H.clearSteps(); }
  document.addEventListener('keydown', ev => {
    if (!tour || ev.target.closest('input,textarea,select')) return;
    if (ev.key === 'ArrowRight'){ $('tcNext').click(); } else if (ev.key === 'ArrowLeft'){ $('tcPrev').click(); }
  });

  // ---- On this day (Wikipedia's daily feed) -------------------------------------------
  const otdBtn = document.createElement('button'); otdBtn.type = 'button'; otdBtn.id = 'otdBtn'; otdBtn.textContent = 'On this day';
  tools.appendChild(otdBtn);
  const SKIP_DESC = /^(country|sovereign|capital|city|continent|island country|state |province|region|ocean|sea\b)/i;
  async function onThisDay(){
    const d = new Date(), mm = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
    const label = d.toLocaleDateString(undefined, {month: 'long', day: 'numeric'});
    $('panel').innerHTML = `<button class="ghost" id="otdBack">← Events in view</button><h2 style="font-size:24px;margin-top:12px">On this day: ${esc(label)}</h2><p class="tiny" id="otdNote">Loading…</p><div id="otdList"></div>`;
    $('otdBack').onclick = () => H.select('__none__');
    let events = [];
    try { events = (await getJSON(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`)).events || []; }
    catch { if ($('otdNote')) $('otdNote').textContent = 'Couldn’t load today’s events right now.'; return; }
    if (!$('otdList')) return;
    const items = events.map(ev => {
      const pages = (ev.pages || []).filter(p => p.coordinates);
      const p = pages.find(x => !SKIP_DESC.test(x.description || '')) || pages[0] || null;
      return {ev, p};
    }).sort((a, b) => b.ev.year - a.ev.year);
    $('otdNote').textContent = `${items.length} events from Wikipedia’s “On this day”. Those with a place open on the map.`;
    $('otdList').innerHTML = items.map(({ev, p}, i) => `<button class="clink otd" data-i="${i}" ${p ? '' : 'disabled'}>
      <span class="y">${esc(H.fmtY(ev.year))}</span><span>${esc(ev.text)}</span></button>`).join('');
    $('otdList').onclick = x => {
      const b = x.target.closest('.clink'); if (!b || b.disabled) return;
      const {ev, p} = items[+b.dataset.i];
      H.setYear(ev.year);
      H.open({qid: p.wikibase_item || ('otd' + b.dataset.i), t: (p.titles && p.titles.normalized) || p.title, y: ev.year, lat: p.coordinates.lat, lon: p.coordinates.lon,
        rel: 'On this day', article: p.content_urls && p.content_urls.desktop ? p.content_urls.desktop.page : null, sl: 50, cat: 'milestone'});
      H.map.flyTo({center: [p.coordinates.lon, p.coordinates.lat], zoom: SKIP_DESC.test(p.description || '') ? 5 : 8, duration: 2000});
    };
  }
  otdBtn.onclick = onThisDay;

  // ---- picture gallery of what's in view -----------------------------------------
  const thumbs = new Map();
  async function thumbsFor(titles){
    const need = titles.filter(t => !thumbs.has(t));
    for (let i = 0; i < need.length; i += 50){
      const chunk = need.slice(i, i + 50);
      try {
        const j = await getJSON('https://en.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&action=query&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=240&titles=' + encodeURIComponent(chunk.join('|')));
        const norm = new Map();
        for (const n of (j.query.normalized || [])) norm.set(n.to, n.from);
        for (const r of (j.query.redirects || [])) norm.set(r.to, norm.get(r.from) || r.from);
        for (const p of (j.query.pages || [])){ const orig = norm.get(p.title) || p.title; thumbs.set(orig, p.thumbnail ? p.thumbnail.source : null); }
        for (const t of chunk) if (!thumbs.has(t)) thumbs.set(t, null);
      } catch { for (const t of chunk) thumbs.set(t, null); }
    }
    return titles.map(t => thumbs.get(t));
  }
  const titleOf = url => decodeURIComponent((url || '').split('/wiki/')[1] || '').replace(/_/g, ' ');

  async function gallery(){
    const items = H.inView().filter(e => e.article).sort((a, b) => (b.sl || 0) - (a.sl || 0)).slice(0, 80);
    $('panel').innerHTML = `<button class="ghost" id="gBack">← List</button><h2 style="font-size:24px;margin-top:12px">Pictures in view</h2>
      <p class="tiny" id="gNote">Loading pictures…</p><div class="gal" id="gal"></div>`;
    $('gBack').onclick = () => H.select('__none__');
    const imgs = await thumbsFor(items.map(e => titleOf(e.article)));
    const withPic = items.map((e, i) => [e, imgs[i]]).filter(([, src]) => src).slice(0, 48);
    if (!$('gal')) return;
    $('gNote').textContent = withPic.length ? `${withPic.length} of the best-known events in view. Click one to open it.` : 'No pictures for the events in view. Try zooming out or another year.';
    $('gal').innerHTML = withPic.map(([e, src]) => `<button class="gitem" data-id="${esc(e.id)}"><img src="${esc(src)}" alt="" loading="lazy"><span class="gy">${esc(H.fmtY(e.y))}</span><span class="gt">${esc(e.t)}</span></button>`).join('');
    $('gal').onclick = ev => { const b = ev.target.closest('.gitem'); if (b) H.select(b.dataset.id, false); };
  }
  $('panel').addEventListener('click', ev => { if (ev.target.id === 'galleryBtn') gallery(); });
})();
