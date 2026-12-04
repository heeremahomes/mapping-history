// History Mapped — main app
try {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---- trust levels ---------------------------------------------------------
const TRUST = {
  ok:   {name:'Sourced',          color:'#1f5fa8'},
  wiki: {name:'Wikipedia',        color:'#2f7d6d'},
  q:    {name:'Questionable',     color:'#c47a00'},
  st:   {name:'Story / memory',   color:'#b0306a'}
};
const show = {ok:true, wiki:true, q:true, st:true};

// ---- time scale: deep time is squeezed, recent centuries get room ---------
const ANCHORS = [[-3000,0],[0,110],[1000,220],[1500,320],[1800,520],[1900,720],[2026,1000]];
function interp(v, from, to){
  for (let i = 1; i < ANCHORS.length; i++){
    const a = ANCHORS[i-1], b = ANCHORS[i];
    if (v <= b[from] || i === ANCHORS.length - 1) return a[to] + (b[to]-a[to]) * (v - a[from]) / (b[from]-a[from]);
  }
}
const toYear = v => Math.round(interp(v, 1, 0));
const toVal  = y => Math.max(0, Math.min(1000, interp(y, 0, 1)));
const fmtY = y => y < 0 ? `${-y} BCE` : (y < 1000 ? `${y} CE` : String(y));
const TODAY = new Date().getFullYear();

// ---- state ----------------------------------------------------------------
let year = 1850, sel = null, adding = false;
let wikiNotable = [], wikiBox = [];
const win = () => +$('win').value;
const allEvents = () => [...window.CURATED, ...Store.memories(), ...wikiNotable, ...wikiBox];
const byId = id => allEvents().find(e => e.id === id);

function vis(e){ // 0 = hidden, 1 = right on the year, fades with distance
  const a = e.y, b = e.until ?? e.y, w = win();
  const d = year < a ? a - year : year > b ? year - b : 0;
  return d > w ? 0 : 1 - (d / (w + 1)) * 0.7;
}

// ---- map ------------------------------------------------------------------
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [-40, 35], zoom: 1.8, attributionControl: {compact: true}
});
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
map.on('error', e => status('Map error: ' + ((e.error && e.error.message) || 'unknown')));
setTimeout(() => { if (!map.loaded() && $('status').textContent === 'Loading map…') status('Map is still loading after 15 seconds. Something is being blocked.'); }, 15000);
map.addControl(new maplibregl.ScaleControl({unit:'imperial'}), 'bottom-right');

map.on('load', () => { try {
  map.addSource('ev', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  const color = ['match', ['get','trust'], 'ok', TRUST.ok.color, 'wiki', TRUST.wiki.color, 'q', TRUST.q.color, TRUST.st.color];
  map.addLayer({id:'ev-dots', type:'circle', source:'ev', paint:{
    'circle-radius': ['interpolate',['linear'],['zoom'], 1,['+',2.5,['*',5,['get','w']]], 8,['+',5,['*',6,['get','w']]], 14,['+',8,['*',6,['get','w']]]],
    'circle-color': ['case', ['==',['get','trust'],'st'], '#ffffff', color],
    'circle-stroke-color': ['case', ['==',['get','sel'],1], '#111111', ['==',['get','trust'],'st'], TRUST.st.color, '#ffffff'],
    'circle-stroke-width': ['case', ['==',['get','sel'],1], 3, ['==',['get','trust'],'st'], 3, 1.5],
    'circle-opacity': ['get','o'], 'circle-stroke-opacity': ['get','o']
  }, layout:{'circle-sort-key':['get','w']}});
  map.addLayer({id:'ev-labels', type:'symbol', source:'ev', minzoom: 9, layout:{
    'text-field':['get','t'], 'text-font':['Noto Sans Regular'], 'text-size':12,
    'text-offset':[0.9,0], 'text-anchor':'left', 'text-max-width':14, 'symbol-sort-key':['-',1,['get','w']]
  }, paint:{'text-color':'#1d2226','text-halo-color':'#ffffff','text-halo-width':1.6,'text-opacity':['get','o']}});

  const pop = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:10});
  map.on('mouseenter','ev-dots', e => {
    map.getCanvas().style.cursor = 'pointer';
    const p = e.features[0].properties;
    pop.setLngLat(e.features[0].geometry.coordinates).setHTML(`<b>${esc(fmtY(p.y))}</b> · ${esc(p.t)}`).addTo(map);
  });
  map.on('mouseleave','ev-dots', () => { map.getCanvas().style.cursor = adding ? 'crosshair' : ''; pop.remove(); });
  map.on('click', e => {
    const hit = map.queryRenderedFeatures(e.point, {layers:['ev-dots']});
    if (hit.length && !adding){ select(hit[0].properties.id); return; }
    if (adding) openAdd(e.lngLat.lat, e.lngLat.lng);
  });
  map.on('moveend', () => { if (!sel && !adding) home(); fetchWiki(); });
  refresh(); fetchWiki();
} catch (err) { status('Error while setting up pins: ' + err.message); } });

function refresh(){
  const maxSl = Math.max(50, ...wikiNotable.map(e => e.sl || 0));
  const feats = [];
  for (const e of allEvents()){
    if (!show[e.trust]) continue;
    const o = vis(e); if (!o) continue;
    const w = e.trust === 'wiki' ? Math.min(1, Math.sqrt((e.sl || 1) / maxSl)) : 0.55;
    feats.push({type:'Feature', geometry:{type:'Point', coordinates:[e.lon, e.lat]},
      properties:{id:e.id, t:e.t, y:e.y, trust:e.trust, o:+o.toFixed(2), w:+w.toFixed(3), sel: e.id === sel ? 1 : 0}});
  }
  const src = map.getSource && map.getSource('ev');
  if (src) src.setData({type:'FeatureCollection', features:feats});
  $('yearBig').textContent = fmtY(year);
  if (!sel && !adding) home();
}

// ---- live data from Wikidata (debounced) -----------------------------------
let timer = null, ctrl = null;
function fetchWiki(){
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (ctrl) ctrl.abort();
    ctrl = new AbortController();
    const B = Math.max(10, win());
    const y0 = Math.floor((year - win()) / B) * B, y1 = Math.ceil((year + win()) / B) * B;
    status('Loading events from Wikidata…');
    try {
      const jobs = [Wikidata.notable(y0, y1, ctrl.signal)];
      if (map.getZoom() >= 7){
        const b = map.getBounds(), r = v => Math.round(v * 4) / 4;
        jobs.push(Wikidata.inBox({w:r(b.getWest())-.25, s:r(b.getSouth())-.25, e:r(b.getEast())+.25, n:r(b.getNorth())+.25}, y0, y1, ctrl.signal));
      }
      const [n, bx] = await Promise.all(jobs);
      wikiNotable = n; wikiBox = bx || [];
      refresh();
      status(`${countInView()} events in view`);
    } catch (err){
      if (err.name === 'AbortError') return;
      status('Couldn’t reach Wikidata just now. Showing our own events only.');
      console.warn(err);
    }
  }, 500);
}
function status(t){ $('status').textContent = t; }

function inView(){
  const b = map.getBounds();
  return allEvents().filter(e => show[e.trust] && vis(e) && b.contains([e.lon, e.lat]));
}
function countInView(){ return inView().length; }

// ---- side panel ------------------------------------------------------------
const dot = t => `<span class="dot${t==='st'?' ring':''}" style="background:${TRUST[t].color};border-color:${TRUST[t].color}"></span>`;
const badge = t => `<span class="badge" style="background:${TRUST[t].color}">${TRUST[t].name}</span>`;

function home(){
  const list = inView().sort((a,b) => a.y - b.y || (b.sl||0) - (a.sl||0)).slice(0, 200);
  $('side').innerHTML = `
    <div class="listhead"><h3>${list.length} events in view</h3><span class="tiny">${esc(fmtY(year - win()))} to ${esc(fmtY(Math.min(TODAY, year + win())))}</span></div>
    ${list.length ? '' : '<p class="tiny">Nothing here in these years. Try a wider ± range, another year, or zoom in: zooming past city level pulls in buildings and local events too.</p>'}
    <div class="list">${list.map(e => `<button data-id="${esc(e.id)}"><span class="y">${esc(fmtY(e.y))}</span>${dot(e.trust)}<span>${esc(e.t)}<span class="ty">${esc(e.type || '')}</span></span></button>`).join('')}</div>
    <p class="tiny" style="margin-top:16px">Blue and pink-ring pins are our own entries. Teal pins come live from Wikipedia’s open database, Wikidata. Zoom in closer than a region to see local buildings and events.</p>`;
  const l = $('side').querySelector('.list');
  if (l) l.onclick = ev => { const b = ev.target.closest('button'); if (b) select(b.dataset.id, true); };
}

async function select(id, fly){
  const e = byId(id); if (!e) return home();
  sel = id;
  if (!vis(e)){ year = e.y; syncYear(); }
  refresh();
  if (fly && !map.getBounds().contains([e.lon, e.lat])) map.easeTo({center:[e.lon, e.lat], zoom: Math.max(map.getZoom(), 6)});
  const when = e.when || (fmtY(e.y) + (e.until ? ` – ${fmtY(e.until)}` : ''));
  const wd = e.qid ? `https://www.wikidata.org/wiki/${e.qid}` : null;
  const cm = Store.comments(id);
  $('side').innerHTML = `
    <button class="ghost" id="back">← Events in view</button>
    <div style="margin-top:14px">${badge(e.trust)}</div>
    <h2>${esc(e.t)}</h2>
    <div class="when">${esc(when)}${e.type ? ' · ' + esc(e.type) : ''}${e.by ? ' · added by ' + esc(e.by) : ''}</div>
    <div id="sum">${e.d ? `<p>${esc(e.d)}</p>` : (e.article ? '<p class="tiny">Loading summary…</p>' : '<p class="tiny">No English Wikipedia article for this one yet.</p>')}</div>
    ${e.article || wd ? `<div class="links">${e.article ? `<a href="${esc(e.article)}" target="_blank" rel="noopener">Read on Wikipedia</a>` : ''}${wd ? `<a href="${esc(wd)}" target="_blank" rel="noopener">Wikidata record</a>` : ''}</div>` : ''}
    ${e.src && e.src.length ? `<div class="tiny" style="margin-top:12px">Sources</div><ul class="src">${e.src.map(([n,u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul>` : ''}
    ${e.src && !e.src.length && e.trust !== 'wiki' ? `<p class="tiny">No sources yet. ${e.trust === 'st' ? 'This is a personal account.' : 'Attaching one would mark it sourced.'}</p>` : ''}
    ${e.mine ? '<button class="ghost" id="del" style="margin-top:10px">Remove my memory</button>' : ''}
    <div class="sect"><h3>Discussion (${cm.length})</h3>
      ${cm.map(c => `<div class="cm"><b>${esc(c.by)}</b> <small>${esc(c.at)}</small><div>${esc(c.txt)}</div></div>`).join('') || '<div class="tiny">No comments yet.</div>'}
      <form id="cf"><label for="ct">Add a comment</label><textarea id="ct" placeholder="Know more? Have a source? Say so here."></textarea><button class="primary">Post</button></form>
      <div class="tiny" style="margin-top:6px">For now comments are saved in this browser only.</div>
    </div>`;
  $('back').onclick = () => { sel = null; refresh(); };
  $('cf').onsubmit = ev => { ev.preventDefault(); const v = $('ct').value.trim(); if (!v) return;
    Store.addComment(id, {by:'You', at:new Date().toLocaleDateString(), txt:v}); select(id); };
  if ($('del')) $('del').onclick = () => { Store.removeMemory(id); sel = null; refresh(); };
  if (!e.d && e.article){
    try {
      const s = await Wikidata.summary(e.article);
      if (sel !== id || !$('sum')) return;
      $('sum').innerHTML = s ? `${s.img ? `<img class="thumb" src="${esc(s.img)}" alt="">` : ''}<p>${esc(s.text)}</p>` : '';
    } catch { if ($('sum')) $('sum').innerHTML = ''; }
  }
}

// ---- add a memory ----------------------------------------------------------
function setAdding(on){
  adding = on; $('addBtn').setAttribute('aria-pressed', on);
  map.getCanvas().style.cursor = on ? 'crosshair' : '';
  if (on){ sel = null; refresh(); $('side').innerHTML = '<h2 style="font-size:24px">Add a memory</h2><p>Click the spot on the map where it happened. Zoom in first for a precise spot.</p><button class="ghost" id="cancelAdd">Cancel</button>'; $('cancelAdd').onclick = () => setAdding(false); }
  else refresh();
}
$('addBtn').onclick = () => setAdding(!adding);
function openAdd(lat, lon){
  $('side').innerHTML = `<h2 style="font-size:24px">Add a memory</h2><form id="af">
    <label for="at">What happened</label><input id="at" type="text" required>
    <label for="ay">Year</label><input id="ay" type="number" value="${year}" required>
    <label for="ad">The story</label><textarea id="ad"></textarea>
    <label for="atr">How sure is it?</label>
    <select id="atr"><option value="st">Story / memory</option><option value="q">Questionable fact</option><option value="ok">Sourced fact</option></select>
    <label for="as">Source link (needed for sourced)</label><input id="as" type="text" placeholder="https://">
    <button class="primary">Drop pin</button> <button type="button" class="ghost" id="cancelAdd">Cancel</button></form>
    <p class="tiny">Saved in this browser for now.</p>`;
  $('cancelAdd').onclick = () => setAdding(false);
  $('af').onsubmit = ev => {
    ev.preventDefault();
    let tr = $('atr').value; const s = $('as').value.trim();
    if (tr === 'ok' && !/^https?:\/\//.test(s)) tr = 'q';
    const id = 'me-' + Date.now();
    Store.addMemory({id, t:$('at').value.trim() || 'Untitled', y:+$('ay').value || year, lat, lon, trust:tr, type:'Memory',
      by:'You', mine:true, d:$('ad').value.trim(), src: s ? [[s, s]] : []});
    adding = false; $('addBtn').setAttribute('aria-pressed','false'); map.getCanvas().style.cursor = '';
    select(id);
  };
}

// ---- legend ------------------------------------------------------------------
$('legend').innerHTML = Object.entries(TRUST).map(([k,v]) => `<button class="chip" data-k="${k}" aria-pressed="true">${dot(k)}${v.name}</button>`).join('');
$('legend').onclick = e => { const b = e.target.closest('.chip'); if (!b) return;
  show[b.dataset.k] = !show[b.dataset.k]; b.setAttribute('aria-pressed', show[b.dataset.k]); refresh(); };

// ---- place search (OpenStreetMap Nominatim) -----------------------------------
$('searchForm').onsubmit = async ev => {
  ev.preventDefault();
  const q = $('searchBox').value.trim(); if (!q) return;
  status('Finding ' + q + '…');
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q));
    const [hit] = await r.json();
    if (!hit){ status('No place found for “' + q + '”'); return; }
    const bb = hit.boundingbox.map(Number);
    map.fitBounds([[bb[2], bb[0]], [bb[3], bb[1]]], {maxZoom: 13, padding: 40});
  } catch { status('Place search is unavailable right now.'); }
};

// ---- timeline ------------------------------------------------------------------
const slider = $('slider');
const TICKS = [-3000,-1000,0,1000,1500,1800,1900,1950,2000];
function drawTicks(){ // only show labels that have room, so they never overlap
  const W = $('ticks').clientWidth || 600; let last = -1e9; const out = [];
  for (const y of TICKS){ const x = toVal(y) / 1000 * W; if (x - last < 58) continue; last = x;
    out.push(`<span style="left:${toVal(y)/10}%">${y < 0 ? (-y) + ' BCE' : y}</span>`); }
  $('ticks').innerHTML = out.join('');
}
drawTicks(); new ResizeObserver(drawTicks).observe($('ticks'));
function syncYear(){ slider.value = toVal(year); $('yearInput').value = year; $('yearBig').textContent = fmtY(year); }
slider.oninput = () => { year = Math.min(TODAY, toYear(+slider.value)); $('yearInput').value = year; refresh(); fetchWiki(); };
$('yearInput').onchange = () => { const v = parseInt($('yearInput').value, 10); if (isNaN(v)) return; year = Math.max(-3000, Math.min(TODAY, v)); syncYear(); refresh(); fetchWiki(); };
$('win').onchange = () => { refresh(); fetchWiki(); };
let playing = null;
$('play').onclick = () => {
  if (playing){ clearInterval(playing); playing = null; $('play').textContent = '▶'; return; }
  if (+slider.value >= 1000) slider.value = 0;
  $('play').textContent = '❚❚';
  playing = setInterval(() => {
    const v = Math.min(1000, +slider.value + 1); slider.value = v; slider.oninput();
    if (v >= 1000){ clearInterval(playing); playing = null; $('play').textContent = '▶'; }
  }, 120);
};
document.addEventListener('keydown', e => { if (e.key === 'Escape'){ if (adding) setAdding(false); else if (sel){ sel = null; refresh(); } } });

syncYear();
} catch (err) { document.getElementById('status').textContent = 'Error: ' + err.message + ' ' + ((err.stack||'').split('\n')[1]||''); }
