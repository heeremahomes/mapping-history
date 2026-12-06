// History Mapped — main app
// Everything lives inside one function so every browser (Safari included) scopes it the same way.
(function(){
'use strict';
const trace = window.HM_trace || function(){};
trace('app.js start');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('hm.' + k)); localStorage.setItem('hm.' + k, JSON.stringify(v)); } catch { return null; } };

// ---- trust levels (pin colour) and categories (what kind of history) -------
const TRUST = {
  ok:   {name:'Sourced',          color:'#1f5fa8'},
  wiki: {name:'Wikipedia',        color:'#2f7d6d'},
  q:    {name:'Questionable',     color:'#c47a00'},
  st:   {name:'Story / memory',   color:'#b0306a'}
};
const show = {ok:true, wiki:true, q:true, st:true};
const CATS = HMIcons.CATS;
const showCat = Object.fromEntries(CATS.map(c => [c.key, true]));   // everything on by default, every visit
// Our own entries carry a "type"; sort them into the same kinds of history as the big dataset.
const TYPE_TO_CAT = {
  'Battle':'war','War':'war','Siege':'war','Conflict':'war',
  'Disaster':'disaster','Epidemic':'disaster','Shipwreck':'disaster',
  'Politics':'politics','Treaty':'politics','Law':'politics','Labor':'politics','Civic':'politics','Preservation':'politics',
  'Odd story':'odd', 'People':'people',
  'Building':'building','Fort':'building','Engineering':'building','Park':'building','Art':'building',
  'Sports':'culture','Culture':'culture','Food':'building','Media':'building','Business':'building','Education':'building',
  'Founding':'place','Settlement':'place',
  'Other':'other',
  'Memory':'memory'
};
const catOfOurs = e => e.cat || TYPE_TO_CAT[e.type] || (e.mine ? 'memory' : 'milestone');
const ymd = d => { const m = /^(-?\d+)-(\d+)-(\d+)/.exec(d); return m ? [+m[1], +m[2], +m[3]] : [0, 1, 1]; };
const dec = d => { const [y, m, dd] = ymd(d); return y + (m - 1) / 12 + (dd - 1) / 365; };
const yr = d => ymd(d)[0];
for (const r of (window.ROUTES || [])){
  const first = r.stops[0], last = r.stops[r.stops.length - 1];
  window.CURATED.push({id: 'rt-' + r.id, t: r.t, y: yr(first.d), until: yr(last.d), lat: first.lat, lon: first.lon,
    trust: 'ok', cat: r.cat, type: 'Journey', d: r.d, src: r.src, route: r});
}
for (const e of window.CURATED) e.cat = catOfOurs(e);
// keep longitudes continuous so routes across the Pacific don't wrap the wrong way
function unwrap(coords){ const out = []; let prev = null;
  for (const [x, y] of coords){ let lx = x; if (prev !== null){ while (lx - prev > 180) lx -= 360; while (prev - lx > 180) lx += 360; } out.push([lx, y]); prev = lx; }
  return out; }
const routesFor = e => { if (!e.article) return []; const t = decodeURIComponent(e.article.split('/wiki/')[1] || '').replace(/_/g, ' ');
  return (window.ROUTES || []).filter(r => (r.people || []).includes(t)); };
// hand-written stories that name this person (by Wikipedia title) in their people list
const storiesFor = e => { if (!e.article) return []; const t = decodeURIComponent(e.article.split('/wiki/')[1] || '').replace(/_/g, ' ');
  return window.CURATED.filter(c => !c.route && c.id !== e.id && (c.people || []).includes(t)); };
const articleTitle = e => e.article ? decodeURIComponent(e.article.split('/wiki/')[1] || '').replace(/_/g, ' ') : null;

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

// ---- where we start: from the address bar (#year/lat/lon/zoom) if present ---
function readHash(){
  const m = /^#(-?\d+)\/(-?[\d.]+)\/(-?[\d.]+)\/([\d.]+)/.exec(location.hash);
  return m ? {year:+m[1], lat:+m[2], lon:+m[3], zoom:+m[4]} : null;
}
const start = readHash() || {year:1850, lat:35, lon:-40, zoom:1.8};

// ---- state ----------------------------------------------------------------
let year = Math.max(-3000, Math.min(TODAY, start.year)), sel = null, adding = false;
let dataEvents = [], dataIds = new Set(), wikiBox = [], shownList = [], inYears = 0, catCounts = {};
const win = () => +$('win').value;
const ours = () => [...window.CURATED, ...Store.memories().map(m => (m.cat = m.cat || 'memory', m))];
let extraEvents = [], hoverId = null;   // items opened from a connection that aren't in the loaded data
const allEvents = () => [...ours(), ...Markers.list(), ...dataEvents, ...wikiBox.filter(e => !dataIds.has(e.id)), ...extraEvents.filter(e => !dataIds.has(e.id))];
const byId = id => allEvents().find(e => e.id === id);
const catOn = e => showCat[e.cat || 'milestone'] !== false;

function vis(e){ // 0 = hidden, 1 = right on the year, fades with distance
  const a = e.y, b = e.until ?? e.y, w = win();
  const d = year < a ? a - year : year > b ? year - b : 0;
  return d > w ? 0 : 1 - (d / (w + 1)) * 0.7;
}

// ---- map ------------------------------------------------------------------
const STYLES = ['https://tiles.openfreemap.org/styles/liberty', 'https://demotiles.maplibre.org/style.json'];
let styleIdx = 0;
trace('creating map');
const map = new maplibregl.Map({
  container: 'map', style: STYLES[0],
  center: [start.lon, start.lat], zoom: start.zoom, attributionControl: {compact: true}
});
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
map.addControl(new maplibregl.ScaleControl({unit:'imperial'}), 'bottom-right');
map.on('error', e => { // if the main map style can't load, fall back to a simpler backup map
  const msg = (e.error && e.error.message) || '';
  console.warn('Map:', msg);
  if (!map.isStyleLoaded() && !map.loaded() && styleIdx < STYLES.length - 1 && /style|Failed to fetch|NetworkError|Load failed/i.test(msg)){
    styleIdx++; status('Main map unavailable, using a simpler backup map…'); map.setStyle(STYLES[styleIdx]);
  }
});
map.on('styleimagemissing', e => {
  if (/^hm-/.test(e.id)) { HMIcons.addAll(map); return; }
  if (!map.hasImage(e.id)) map.addImage(e.id, {width:1, height:1, data:new Uint8Array(4)});
});
setTimeout(() => { if (!map.loaded() && $('status').textContent === 'Loading map…'){
  status('The map is slow to load');
  window.HM_notice && HM_notice('The map is taking a long time to load. Your connection may be slow, or something (a firewall or content blocker) may be blocking tiles.openfreemap.org.');
} }, 20000);

trace('map created');
map.on('load', () => {
  trace('map load event');
  map.addSource('ev', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  HMIcons.addAll(map);
  map.addLayer({id:'ev-sel', type:'circle', source:'ev', filter:['==',['get','sel'],1], paint:{
    'circle-radius': ['interpolate',['linear'],['zoom'], 1, 13, 8, 17, 14, 22],
    'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#111111', 'circle-stroke-width': 3 }});
  map.addLayer({id:'ev-dots', type:'symbol', source:'ev', layout:{
    'icon-image': ['concat', 'hm-', ['get','cat'], '-', ['get','trust']],
    'icon-size': ['interpolate',['linear'],['zoom'], 1,['+',0.34,['*',0.3,['get','w']]], 7,['+',0.5,['*',0.3,['get','w']]], 13,['+',0.72,['*',0.25,['get','w']]]],
    'icon-allow-overlap': true, 'icon-ignore-placement': true,
    'symbol-sort-key': ['get','w']
  }, paint:{'icon-opacity':['get','o']}});
  trace('dots layer added');
  map.addLayer({id:'ev-labels', type:'symbol', source:'ev', minzoom: 8, layout:{
    'text-field':['get','t'], 'text-font':['Noto Sans Regular'], 'text-size':12,
    'text-offset':[1.2,0], 'text-anchor':'left', 'text-max-width':14, 'symbol-sort-key':['-',1,['get','w']]
  }, paint:{'text-color':'#1d2226','text-halo-color':'#ffffff','text-halo-width':1.6,'text-opacity':['get','o']}});

  const pop = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:10});
  map.on('mouseenter','ev-dots', e => {
    map.getCanvas().style.cursor = 'pointer';
    const p = e.features[0].properties;
    pop.setLngLat(e.features[0].geometry.coordinates).setHTML(`<b>${esc(fmtY(p.y))}</b> · ${esc(p.t)}`).addTo(map);
    hoverId = p.id;
    const ev = byId(p.id);
    if (ev && ev.article) setTimeout(() => {
      if (hoverId !== p.id) return;
      Wikidata.summary(ev.article).then(s => {
        if (hoverId !== p.id || !s || !s.img) return;
        pop.setHTML(`<img class="popimg" src="${esc(s.img)}" alt=""><div><b>${esc(fmtY(p.y))}</b> · ${esc(p.t)}</div>`);
      }).catch(() => {});
    }, 250);
  });
  map.on('mouseleave','ev-dots', () => { map.getCanvas().style.cursor = adding ? 'crosshair' : ''; pop.remove(); hoverId = null; });
  map.on('click', e => {
    if (map.queryRenderedFeatures(e.point, {layers:['conn-pts']}).length) return;
    const hit = map.queryRenderedFeatures(e.point, {layers:['ev-dots']});
    if (hit.length && !adding){ select(hit[0].properties.id); return; }
    if (adding){ openAdd(e.lngLat.lat, e.lngLat.lng); return; }
    const city = Cities.at(e.point);
    if (city){
      const exact = city.ny === year;
      new maplibregl.Popup({offset: 6}).setLngLat(e.lngLat).setHTML(`<div class="landpop"><b>${esc(city.name)}</b><br>${exact ? '' : 'about '}${Number(city.p).toLocaleString()} people in ${esc(fmtY(year))}<br><small>${exact ? 'count' : 'nearest count: ' + Number(city.np).toLocaleString() + ' in ' + esc(fmtY(city.ny))} · first count ${esc(fmtY(city.first))} · census figures via Wikipedia &amp; Wikidata</small><br><a href="https://www.wikidata.org/wiki/${esc(city.qid)}" target="_blank" rel="noopener">Population figures</a></div>`).addTo(map);
      return;
    }
    const land = Borders.at(e.point);
    if (land){
      const wp = land.wikipedia ? (String(land.wikipedia).startsWith('http') ? land.wikipedia : 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(land.wikipedia).replace(/ /g, '_'))) : null;
      new maplibregl.Popup({offset: 6}).setLngLat(e.lngLat).setHTML(`<div class="landpop"><b>${esc(land.name)}</b>${land.SUBJECTO && land.SUBJECTO !== land.name ? `<br><span>part of ${esc(land.SUBJECTO)}</span>` : ''}<br><small>on the ${esc(fmtY(year))} map${land.rough ? ' · borders approximate' : ''}</small>${wp ? `<br><a href="${esc(wp)}" target="_blank" rel="noopener">Read about it</a>` : ''}</div>`).addTo(map);
    }
  });
  map.on('moveend', () => {
    const deep = map.getZoom() >= DEEP_ZOOM;
    if (deep !== lastDeep){ lastDeep = deep; loadData(); }
    refresh(); loadLocal(); writeHash(); Markers.maybeLoad(map);
  });
  // journeys: drawn only while one is selected
  map.addSource('routes', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addLayer({id:'route-lines', type:'line', source:'routes', layout:{'line-cap':'round','line-join':'round'},
    paint:{'line-color':['get','color'], 'line-width':3, 'line-opacity':['*', 0.55, ['get','o']]}}, 'ev-sel');
  map.on('click', 'route-lines', ev => { if (!map.queryRenderedFeatures(ev.point, {layers:['ev-dots','conn-pts']}).length) select(ev.features[0].properties.id, false); });
  map.on('mouseenter','route-lines', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave','route-lines', () => map.getCanvas().style.cursor = '');
  Borders.init(map, 'route-lines');
  Borders.update(year); Cities.update(year);
  Cities.init(map, 'route-lines'); Cities.update(year);
  Markers.onLoad = () => refresh(); Markers.maybeLoad(map);
  // connections: lines and labelled points for whatever is selected
  map.addSource('conn', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addLayer({id:'conn-spoke', type:'line', source:'conn', filter:['==',['get','role'],'spoke'],
    paint:{'line-color':['get','color'], 'line-width':1.6, 'line-dasharray':[2,2], 'line-opacity':0.8}}, 'ev-sel');
  map.addLayer({id:'conn-path', type:'line', source:'conn', filter:['==',['get','role'],'path'],
    paint:{'line-color':'#111111', 'line-width':3, 'line-opacity':0.85}}, 'ev-sel');
  map.addLayer({id:'conn-pts', type:'circle', source:'conn', filter:['==',['get','role'],'pt'],
    paint:{'circle-radius':['case',['has','num'],9,6], 'circle-color':['case',['has','num'],'#111111','#ffffff'], 'circle-stroke-color':['case',['has','num'],'#ffffff',['get','color']], 'circle-stroke-width':['case',['has','num'],2,3]}});
  map.addLayer({id:'conn-nums', type:'symbol', source:'conn', filter:['all',['==',['get','role'],'pt'],['has','num']], layout:{
    'text-field':['to-string',['get','num']], 'text-font':['Noto Sans Regular'], 'text-size':11, 'text-allow-overlap':true, 'text-ignore-placement':true},
    paint:{'text-color':'#ffffff'}});
  map.addLayer({id:'conn-labels', type:'symbol', source:'conn', filter:['all',['==',['get','role'],'pt'],['==',['get','showLabel'],true]], layout:{
    'text-field':['get','label'], 'text-font':['Noto Sans Regular'], 'text-size':12, 'text-offset':[0.8,0], 'text-anchor':'left',
    'text-max-width':16, 'symbol-sort-key':['-', 0, ['get','sl']]},
    paint:{'text-color':'#111111','text-halo-color':'#ffffff','text-halo-width':2}});
  map.on('click', 'conn-pts', ev => { const i = ev.features[0].properties.i; if (i >= 0 && connLinks[i]) openLink(connLinks[i]); });
  const cpop = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:10});
  map.on('mouseenter','conn-pts', ev => { map.getCanvas().style.cursor = 'pointer';
    cpop.setLngLat(ev.features[0].geometry.coordinates).setHTML(esc(ev.features[0].properties.label)).addTo(map); });
  map.on('mouseleave','conn-pts', () => { map.getCanvas().style.cursor = ''; cpop.remove(); });
  trace('labels layer + handlers added');
  status('Map ready');
  refresh(); loadData(); loadLocal();
});

// ---- which pins to draw ----------------------------------------------------
// Zoomed out, only the most notable pins show so the map never turns into a blob;
// zooming in reveals more. Our own entries always show.
function capFor(z){ return z < 2.5 ? 700 : z < 4 ? 1100 : z < 6 ? 1600 : z < 8 ? 2500 : 4000; }
// Events get first claim on the limited pins when zoomed out; people and town foundings are many,
// so they count for less and fill in as you zoom closer.
const KIND_WEIGHT = {war:1.6, disaster:1.8, politics:1.5, odd:1.8, culture:1.2, other:1.1, milestone:1.4, building:0.6, place:0.45, people:0.4, local:0.8};
function shareFor(cat, z){ // most of the zoomed-out pins one kind may take
  if (cat === 'people') return z < 4 ? 0.18 : z < 6 ? 0.25 : z < 8 ? 0.35 : 1;
  if (cat === 'place')  return z < 4 ? 0.12 : z < 6 ? 0.18 : z < 8 ? 0.28 : 1;
  if (cat === 'building') return z < 4 ? 0.18 : z < 6 ? 0.25 : z < 8 ? 0.35 : 1;
  return 1;
}
let refreshN = 0;
function refresh(){
  const rn = ++refreshN; if (rn <= 5) trace('refresh #' + rn + ' start');
  const z = map.getZoom();
  const b = map.getBounds(), padX = (b.getEast() - b.getWest()) * 0.25, padY = (b.getNorth() - b.getSouth()) * 0.25;
  const W = b.getWest() - padX, E = b.getEast() + padX, S = b.getSouth() - padY, N = b.getNorth() + padY;
  const near = e => z < 2.5 || (e.lat >= S && e.lat <= N && (W < -180 || E > 180 || (e.lon >= W && e.lon <= E)));
  const ourList = [], theirs = [];
  let count = 0;
  const vb = map.getBounds();
  catCounts = {};
  for (const e of allEvents()){
    if (!show[e.trust]) continue;
    const o = vis(e); if (!o) continue;
    const c = e.cat || 'milestone';
    if (vb.contains([e.lon, e.lat])) catCounts[c] = (catCounts[c] || 0) + 1;
    if (!catOn(e)) continue;
    count++;
    if (!near(e)) continue;
    (e.trust === 'wiki' || e.pool ? theirs : ourList).push([e, o]);
  }
  const score = e => ((e.sl || 0) + 1) * (KIND_WEIGHT[e.cat] ?? 1);
  theirs.sort((a, b) => score(b[0]) - score(a[0]));
  const cap = capFor(z), taken = {}, chosen = [], used = new Set();
  const kindOk = it => { const c = it[0].cat || 'other', lim = shareFor(c, z); return lim >= 1 || (taken[c] || 0) < cap * lim; };
  const take = it => { const c = it[0].cat || 'other'; taken[c] = (taken[c] || 0) + 1; chosen.push(it); used.add(it); };
  // First, every part of the view gets a fair share, so well-documented Europe doesn't crowd out
  // Africa, South America or Canada; then the rest go to the biggest stories anywhere.
  const GX = 12, GY = 7, cells = new Map();
  const vw = vb.getWest(), ve = vb.getEast(), vs = vb.getSouth(), vn = vb.getNorth();
  for (const it of theirs){
    const e = it[0];
    const gx = Math.floor((((e.lon - vw) % 360 + 360) % 360) / Math.max(1e-9, ve - vw) * GX), gy = Math.floor((e.lat - vs) / Math.max(1e-9, vn - vs) * GY);
    if (gx < 0 || gx >= GX || gy < 0 || gy >= GY) continue;
    const k = gx * 100 + gy; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(it);
  }
  if (cells.size){
    const per = Math.max(2, Math.floor(cap * 0.45 / cells.size));
    for (const l of cells.values()){ let n = 0; for (const it of l){ if (n >= per) break; if (kindOk(it)){ take(it); n++; } } }
  }
  for (const it of theirs){
    if (chosen.length >= cap) break;
    if (!used.has(it) && kindOk(it)) take(it);
  }
  const picked = ourList.concat(chosen);
  if (sel && !picked.some(p => p[0].id === sel)){ const s = byId(sel); if (s) picked.push([s, 1]); }
  shownList = picked.map(p => p[0]);
  inYears = count;
  const feats = picked.map(([e, o]) => ({type:'Feature', geometry:{type:'Point', coordinates:[e.lon, e.lat]},
    properties:{id:e.id, t:e.t, y:e.y, trust:e.trust, cat:e.cat || 'milestone', o:+o.toFixed(2),
      w: e.pool ? 0.45 : e.trust === 'wiki' ? +Math.min(1, Math.log10((e.sl || 1) + 1) / 2.3).toFixed(3) : 0.6, sel: e.id === sel ? 1 : 0}}));
  const src = map.getSource && map.getSource('ev');
  if (src) src.setData({type:'FeatureCollection', features:feats});
  // journey lines only draw when a journey (or its traveller) is selected; see showRoute / drawConnections
  $('yearBig').textContent = fmtY(year);
  Borders.update(year);
  if (!sel && !adding) home();
  updateFilterCounts();
  if (rn <= 5) trace('refresh #' + rn + ' done');
}

// ---- prebuilt dataset for the years in view ----------------------------------
let dataReq = 0, dataTimer = null, dataWarned = false;
const DEEP_ZOOM = 4;   // closer than this, the obscure 'deep' pins load too
let lastDeep = null;
function loadData(){
  clearTimeout(dataTimer);
  dataTimer = setTimeout(async () => {
    const my = ++dataReq;
    const y0 = year - win(), y1 = year + win();
    const deep = map.getZoom() >= DEEP_ZOOM;
    const quick = Dataset.rangeLoaded(y0, y1, deep);     // show what we already have right away
    if (quick.length){ dataEvents = quick; dataIds = new Set(quick.map(e => e.id)); refresh(); }
    $('spinner').hidden = false;
    try {
      const list = await Dataset.range(y0, y1, deep);
      if (my !== dataReq) return;
      dataEvents = list; dataIds = new Set(list.map(e => e.id));
      refresh(); updateStatus();
    } catch (err){
      console.warn('Dataset:', err);
      if (!dataWarned){ dataWarned = true; status('The big events file isn’t ready yet. Showing our own events.'); }
    } finally { if (my === dataReq) $('spinner').hidden = true; }
  }, playingNow ? 0 : 120);
}

// ---- live local extras from Wikidata when zoomed in close -------------------
let localTimer = null, localCtrl = null;
function loadLocal(){
  clearTimeout(localTimer);
  if (map.getZoom() < 9 || showCat.local === false){ if (wikiBox.length){ wikiBox = []; refresh(); } return; }
  localTimer = setTimeout(async () => {
    if (localCtrl) localCtrl.abort();
    const my = localCtrl = new AbortController();
    const B = Math.max(10, win());
    const y0 = Math.floor((year - win()) / B) * B, y1 = Math.ceil((year + win()) / B) * B;
    const b = map.getBounds(), r = v => Math.round(v * 20) / 20;
    try {
      const list = await Wikidata.inBox({w:r(b.getWest())-.05, s:r(b.getSouth())-.05, e:r(b.getEast())+.05, n:r(b.getNorth())+.05}, y0, y1, my.signal);
      if (my.signal.aborted) return;
      wikiBox = list.map(e => Object.assign(e, {cat:'local'}));
      refresh(); updateStatus();
    } catch (err){ if (!my.signal.aborted) console.warn('Local extras:', err); }
  }, 900);
}

function status(t){ $('status').textContent = t; }
function updateStatus(){ status(`${inView().length} pins in view · ${inYears.toLocaleString()} events in these years`); }

function inView(){
  const b = map.getBounds();
  return shownList.filter(e => b.contains([e.lon, e.lat]));
}

// ---- address bar keeps your place, so you can bookmark or share it ----------
let hashTimer = null;
function writeHash(){
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const c = map.getCenter();
    const h = `#${year}/${c.lat.toFixed(3)}/${c.lng.toFixed(3)}/${map.getZoom().toFixed(1)}`;
    if (h !== location.hash) history.replaceState(null, '', h);
  }, 400);
}
window.addEventListener('hashchange', () => {
  const h = readHash(); if (!h) return;
  year = Math.max(-3000, Math.min(TODAY, h.year)); syncYear();
  map.jumpTo({center:[h.lon, h.lat], zoom:h.zoom}); refresh(); loadData();
});

// ---- side panel ------------------------------------------------------------
const dot = t => `<img class="ico" src="${HMIcons.url('x', t, true)}" alt="">`;
const ico = e => `<img class="ico" src="${HMIcons.url(e.cat || 'milestone', e.trust)}" alt="">`;
const badge = t => `<span class="badge" style="background:${TRUST[t].color}">${TRUST[t].name}</span>`;
const catBadge = e => { const c = CATS.find(x => x.key === (e.cat || 'milestone')) || {}; return `<span class="badge" style="background:${c.color || '#78909c'}">${esc(c.name || '')}</span>`; };

// ---- "Show" checklist: hide or show each kind of history -------------------
function buildFilters(){
  $('filters').innerHTML = `<details class="filters" open>
    <summary><span>Show</span><span class="fbtns"><button type="button" id="fAll">All</button><button type="button" id="fNone">None</button></span></summary>
    <label class="cb layer"><input type="checkbox" id="bordersOn" checked><span class="swatch"></span><span class="cn">Historical borders</span></label>
    <label class="cb layer"><input type="checkbox" id="citiesOn" checked><span class="swatch city"></span><span class="cn">City sizes</span></label>
    <div class="catlist">${CATS.filter(c => !c.hidden).map(c => `<label class="cb"><input type="checkbox" data-c="${c.key}" checked>
      <img class="ico" src="${HMIcons.url(c.key, 'wiki')}" alt=""><span class="cn">${esc(c.name)}</span><span class="n" id="n-${c.key}"></span></label>`).join('')}</div>
  </details>`;
  $('filters').addEventListener('change', ev => {
    if (ev.target.id === 'citiesOn'){ Cities.setVisible(ev.target.checked); return; }
    if (ev.target.id === 'bordersOn'){ Borders.setVisible(ev.target.checked); if (ev.target.checked) Borders.update(year); return; }
    const cb = ev.target.closest('input[data-c]'); if (!cb) return;
    showCat[cb.dataset.c] = cb.checked;
    if (cb.dataset.c === 'local') loadLocal();
    refresh(); updateStatus();
  });
  const setAll = on => { for (const c of CATS) showCat[c.key] = on;
    $('filters').querySelectorAll('input[data-c]').forEach(cb => cb.checked = on); loadLocal(); refresh(); updateStatus(); };
  $('fAll').onclick = ev => { ev.preventDefault(); setAll(true); };
  $('fNone').onclick = ev => { ev.preventDefault(); setAll(false); };
}
function updateFilterCounts(){
  for (const c of CATS){ const el = document.getElementById('n-' + c.key); if (el) el.textContent = catCounts[c.key] ? catCounts[c.key].toLocaleString() : ''; }
}

function home(){
  const sc = e => ((e.sl || 0) + 1) * (KIND_WEIGHT[e.cat] ?? 1);
  const top = inView().filter(e => e.trust !== 'wiki').concat(
    inView().filter(e => e.trust === 'wiki').sort((a, b) => sc(b) - sc(a))).slice(0, 200)
    .sort((a, b) => a.y - b.y || (b.sl || 0) - (a.sl || 0));
  const total = inView().length;
  $('panel').innerHTML = `
    <div class="listhead"><h3>${total > top.length ? `Top ${top.length} of ${total}` : total} events in view</h3><button class="ghost small" id="galleryBtn">Pictures</button></div>
    <div class="tiny" style="margin:-2px 0 6px">${esc(fmtY(year - win()))} to ${esc(fmtY(Math.min(TODAY, year + win())))}</div>
    ${top.length ? '' : '<p class="tiny">Nothing here in these years. Try a wider ± range, another year, or turn on more kinds of history above.</p>'}
    <div class="list">${top.map(e => `<button data-id="${esc(e.id)}"><span class="y">${esc(fmtY(e.y))}</span>${ico(e)}<span>${esc(e.t)}<span class="ty">${esc(e.type || '')}</span></span></button>`).join('')}</div>
    <p class="tiny" style="margin-top:16px">Zoomed out, only the best-known events show; zoom in to see more. The pin’s colour and symbol show the kind of history. Its outline shows the trust level: thin white for Wikipedia, a dark ring for hand-checked sources, dashed amber for questionable, dotted pink for stories and memories.</p>`;
  const l = $('panel').querySelector('.list');
  if (l) l.onclick = ev => { const b = ev.target.closest('button'); if (b) select(b.dataset.id, true); };
}

async function select(id, fly){
  const e = byId(id); if (!e) return home();
  sel = id;
  if (!vis(e)){ year = e.y; syncYear(); loadData(); }
  refresh();
  if (fly && !map.getBounds().contains([e.lon, e.lat])) map.easeTo({center:[e.lon, e.lat], zoom: Math.max(map.getZoom(), 6)});
  const when = e.when || (fmtY(e.y) + (e.until ? ` – ${fmtY(e.until)}` : ''));
  const wd = e.qid ? `https://www.wikidata.org/wiki/${e.qid}` : null;
  const cm = Store.comments(id);
  $('panel').innerHTML = `
    <button class="ghost" id="back">← Events in view</button>
    <div style="margin-top:14px">${catBadge(e)} ${badge(e.trust)}</div>
    <h2>${esc(e.t)}</h2>
    <div class="when">${esc(when)}${e.type ? ' · ' + esc(e.type) : ''}${e.by ? ' · added by ' + esc(e.by) : ''}</div>
    <div id="sum">${e.d ? `<p>${esc(e.d)}</p>` : (e.article ? '<p class="tiny">Loading summary…</p>' : '<p class="tiny">No English Wikipedia article for this one yet.</p>')}</div>
    ${e.article || wd ? `<div class="links">${e.article ? `<a href="${esc(e.article)}" target="_blank" rel="noopener">Read on Wikipedia</a>` : ''}${wd ? `<a href="${esc(wd)}" target="_blank" rel="noopener">Wikidata record</a>` : ''}</div>` : ''}
    ${e.people && e.people.length && !e.route ? `<div class="tiny" style="margin-top:12px">People in this story</div><div class="ppl">${e.people.map(p => `<button class="ghost small pbtn" data-p="${esc(p)}">${esc(p.replace(/ \(.*\)$/, ''))}</button>`).join(' ')}</div>` : ''}
    ${e.src && e.src.length ? `<div class="tiny" style="margin-top:12px">Sources</div><ul class="src">${e.src.map(([n,u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul>` : ''}
    ${e.src && !e.src.length && e.trust !== 'wiki' ? `<p class="tiny">No sources yet. ${e.trust === 'st' ? 'This is a personal account.' : 'Attaching one would mark it sourced.'}</p>` : ''}
    ${e.mine ? '<button class="ghost" id="del" style="margin-top:10px">Remove my memory</button>' : ''}
    ${e.route ? '<div class="sect" id="conn"></div>' : e.qid ? '<div class="sect" id="conn"><h3>Connections</h3><p class="tiny">Finding connections…</p></div>' : ''}
    <div class="sect"><h3>Discussion (${cm.length})</h3>
      ${cm.map(c => `<div class="cm"><b>${esc(c.by)}</b> <small>${esc(c.at)}</small><div>${esc(c.txt)}</div></div>`).join('') || '<div class="tiny">No comments yet.</div>'}
      <form id="cf"><label for="ct">Add a comment</label><textarea id="ct" placeholder="Know more? Have a source? Say so here."></textarea><button class="primary">Post</button></form>
      <div class="tiny" style="margin-top:6px">For now comments are saved in this browser only.</div>
    </div>`;
  $('back').onclick = () => { sel = null; clearConnections(); refresh(); };
  $('panel').querySelectorAll('.pbtn').forEach(b => b.onclick = () => {
    const name = b.dataset.p, hit = allEvents().find(x => x.cat === 'people' && articleTitle(x) === name);
    if (hit) select(hit.id, true); else openPerson(name, b);
  });
  $('cf').onsubmit = ev => { ev.preventDefault(); const v = $('ct').value.trim(); if (!v) return;
    Store.addComment(id, {by:'You', at:new Date().toLocaleDateString(), txt:v}); select(id); };
  if ($('del')) $('del').onclick = () => { Store.removeMemory(id); sel = null; refresh(); };
  if (e.route) showRoute(e); else if (e.qid) showConnections(e); else clearConnections();
  if (!e.d && e.article){
    try {
      const s = await Wikidata.summary(e.article);
      if (sel !== id || !$('sum')) return;
      $('sum').innerHTML = s ? `${s.img ? `<img class="thumb" src="${esc(s.img)}" alt="">` : ''}<p>${esc(s.text)}</p>` : '';
    } catch { if ($('sum')) $('sum').innerHTML = ''; }
  }
}

// ---- connections ----------------------------------------------------------------
let connLinks = [], connFor = null;
const REL_ORDER = ['Born','Commanded','Commander','Fought in','Fought here','Took part in','Took part','Key event','Key event of','Part of','Includes',
  'Lived','Lived here','Studied at','Worked for','Worked in','Played for','Died','Died here','Buried','Buried here','Born here'];
const relRank = r => { const i = REL_ORDER.indexOf(r); return i < 0 ? 99 : i; };
const EVENT_RELS = new Set(['Fought in','Commanded','Took part in','Key event','Lived','Worked in','Studied at','Worked for']);
function catForLink(l){
  if (l.human) return 'people';
  if (/Fought|Command/.test(l.rel)) return 'war';
  if (/Born|Died|Buried|Lived/.test(l.rel)) return 'place';
  if (/Studied|Worked|Played|Designed|Made/.test(l.rel)) return 'building';
  return 'other';
}
const colorOf = cat => (CATS.find(c => c.key === cat) || {}).color || '#555';

function clearConnections(){
  connLinks = []; connFor = null;
  const s = map.getSource && map.getSource('conn'); if (s) s.setData({type:'FeatureCollection', features:[]});
  if (map.getLayer && map.getLayer('ev-dots')) map.setPaintProperty('ev-dots', 'icon-opacity', ['get','o']);
}

async function showConnections(e){
  connFor = e.id; connLinks = [];
  let res;
  try { res = await Connections.load(e); } catch (err){ res = {links: [], ok: false}; }
  if (sel !== e.id || connFor !== e.id || !$('conn')) return;
  const links = res.links.slice().sort((a, b) => relRank(a.rel) - relRank(b.rel) || (a.y ?? 1e9) - (b.y ?? 1e9) || b.sl - a.sl);
  connLinks = links;
  // side panel: grouped by relationship
  const groups = new Map();
  links.forEach((l, i) => { if (!groups.has(l.rel)) groups.set(l.rel, []); groups.get(l.rel).push([l, i]); });
  const onMap = links.filter(l => l.lat !== null).length;
  const journeys = routesFor(e), stories = storiesFor(e);
  $('conn').innerHTML = `<h3>Connections</h3>` + (stories.length ? `<div class="cgroup"><div class="crel">Stories on this map</div>${stories.map(s => `<button class="clink" data-story="${esc(s.id)}"><span class="y">${esc(fmtY(s.y))}</span><img class="ico" src="${HMIcons.url(s.cat || TYPE_TO_CAT[s.type] || 'milestone', 'ok')}" alt=""><span>${esc(s.t)}</span></button>`).join('')}</div>` : '') + (journeys.length ? `<div class="cgroup"><div class="crel">Journeys (on the numbered route)</div>${journeys.map(r => `<button class="clink" data-route="rt-${esc(r.id)}"><span class="y">${esc(fmtY(yr(r.stops[0].d)))}</span><img class="ico" src="${HMIcons.url(r.cat, 'ok')}" alt=""><span>${esc(r.t)}</span></button>`).join('')}</div>` : '') + (links.length ? `
    <p class="tiny">${links.length} connection${links.length > 1 ? 's' : ''}${onMap ? `, ${onMap} with a location` : ''}. ${e.cat === 'people' ? 'The black numbered line is their route through life, in date order.' : 'People are listed here; click one to see their route.'} Click any connection to open it.</p>
    ${onMap ? '<button class="ghost" id="connFit">Zoom map to these</button>' : ''}
    ${[...groups].map(([rel, items]) => `<div class="cgroup"><div class="crel">${esc(rel)}</div>
      ${items.map(([l, i], n) => `<button class="clink${n >= 12 ? ' more' : ''}" data-i="${i}" ${l.lat === null ? 'disabled title="No location on record"' : ''}>
        <span class="y">${l.y !== null ? esc(fmtY(l.y)) : ''}</span><img class="ico" src="${HMIcons.url(catForLink(l), 'wiki')}" alt=""><span>${esc(l.t)}</span></button>`).join('')}
      ${items.length > 12 ? `<button class="ghost cshow" data-rel="${esc(rel)}">Show all ${items.length}</button>` : ''}</div>`).join('')}`
    : `<p class="tiny">${res.ok ? (journeys.length ? '' : 'No connections on record yet.') : 'Couldn’t load connections right now.'}</p>`);
  $('conn').onclick = ev => {
    const b = ev.target.closest('.clink'); if (b && b.dataset.route){ select(b.dataset.route, true); return; }
    if (b && b.dataset.story){ select(b.dataset.story, true); return; }
    if (b && !b.disabled){ openLink(connLinks[+b.dataset.i]); return; }
    const s = ev.target.closest('.cshow'); if (s){ s.closest('.cgroup').querySelectorAll('.more').forEach(x => x.classList.remove('more')); s.remove(); }
    if (ev.target.id === 'connFit') fitConnections(e);
  };
  drawConnections(e, res);
}

function drawConnections(e, res){
  const feats = [], A = [e.lon, e.lat];
  const isPerson = e.cat === 'people';
  // People linked to a battle or place sit at their birthplace, which says little about the event;
  // list them in the panel instead of drawing lines. A person's own page draws their route.
  const pts = connLinks.map((l, i) => [l, i]).filter(([l]) => l.lat !== null && (isPerson || !l.human));
  const onPath = new Set();
  if (isPerson){
    // the route: birthplace, then dated events and places in order, then where they died
    const born = pts.find(([l]) => l.rel === 'Born');
    const steps = [{y: e.y, c: born ? [born[0].lon, born[0].lat] : A, t: 'Born' + (born ? ': ' + born[0].t : ''), i: born ? born[1] : null}];
    for (const [l, i] of pts) if (l.y !== null && !l.human && EVENT_RELS.has(l.rel)) steps.push({y: l.y, c: [l.lon, l.lat], t: l.t, i});
    for (const r of routesFor(e)) for (const s of r.stops) steps.push({y: dec(s.d), c: [s.lon, s.lat], t: s.t, i: null, yr: yr(s.d)});
    if (res.death) steps.push({y: res.death.y ?? 1e9, c: [res.death.lon, res.death.lat], t: 'Died' + (res.death.t ? ': ' + res.death.t : ''), i: null, last: true});
    steps.sort((a, b) => (a.last ? 1 : 0) - (b.last ? 1 : 0) || a.y - b.y);
    if (steps.length > 1) feats.push({type:'Feature', properties:{role:'path'}, geometry:{type:'LineString', coordinates: unwrap(steps.map(s => s.c))}});
    steps.forEach((s, n) => {
      if (s.i !== null) onPath.add(s.i);
      feats.push({type:'Feature', properties:{role:'pt', color:'#111111', i: s.i ?? -1, sl: 1e6 - n, num: n + 1, showLabel: true,
        label: `${n + 1}. ${s.yr != null ? fmtY(s.yr) + ' ' : (s.y !== null && s.y < 1e9 ? fmtY(s.y) + ' ' : '')}${s.t}`}, geometry:{type:'Point', coordinates: s.c}});
    });
  }
  // everything else: dashed spokes; only the best-known get a label (hover shows the rest)
  const rest = pts.filter(([, i]) => !onPath.has(i));
  const labelled = new Set(rest.slice().sort((a, b) => b[0].sl - a[0].sl).slice(0, isPerson ? 8 : 15).map(([, i]) => i));
  for (const [l, i] of rest){
    const cat = catForLink(l), color = colorOf(cat);
    feats.push({type:'Feature', properties:{role:'spoke', color}, geometry:{type:'LineString', coordinates:[A, [l.lon, l.lat]]}});
    feats.push({type:'Feature', properties:{role:'pt', color, i, sl: l.sl, showLabel: labelled.has(i),
      label: (l.y !== null ? fmtY(l.y) + ' ' : '') + l.t + (l.human ? ' (born here)' : '')}, geometry:{type:'Point', coordinates:[l.lon, l.lat]}});
  }
  const s = map.getSource('conn'); if (s) s.setData({type:'FeatureCollection', features:feats});
  map.setPaintProperty('ev-dots', 'icon-opacity', feats.length ? ['*', ['get','o'], 0.35] : ['get','o']);
}

function showRoute(e){
  const r = e.route; connFor = e.id; connLinks = [];
  $('conn').innerHTML = `<h3>Route (${r.stops.length} stops)</h3>
    <p class="tiny">Lines join the stops in order; they don't trace the exact path. Some in-between dates are approximate.</p>
    <button class="ghost" id="connFit">Zoom map to the route</button>
    ${r.stops.map((s, n) => `<button class="clink" data-n="${n}"><span class="y">${esc(fmtY(yr(s.d)))}</span><span class="num">${n + 1}</span><span>${esc(s.t)}</span></button>`).join('')}
    ${(r.people || []).length ? `<p class="tiny" style="margin-top:10px">Travellers: ${r.people.map(esc).join(', ')}</p>` : ''}`;
  const coords = unwrap(r.stops.map(s => [s.lon, s.lat]));
  $('conn').onclick = ev => {
    const b = ev.target.closest('.clink'); if (b){ map.easeTo({center: coords[+b.dataset.n], zoom: Math.max(map.getZoom(), 6)}); return; }
    if (ev.target.id === 'connFit') map.fitBounds(coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0])), {padding: 60, maxZoom: 8});
  };
  drawStops(r.stops.map((s, n) => ({c: coords[n], label: `${n + 1}. ${fmtY(yr(s.d))} ${s.t}`})), []);
  map.fitBounds(coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0])), {padding: 60, maxZoom: 8});
}
// numbered path plus optional extra features
function drawStops(steps, extra){
  const feats = [];
  if (steps.length > 1) feats.push({type:'Feature', properties:{role:'path'}, geometry:{type:'LineString', coordinates: steps.map(s => s.c)}});
  steps.forEach((s, n) => feats.push({type:'Feature', properties:{role:'pt', color:'#111111', i: s.i ?? -1, sl: 1e6 - n, num: n + 1, showLabel: true, label: s.label},
    geometry:{type:'Point', coordinates: s.c}}));
  const src = map.getSource('conn'); if (src) src.setData({type:'FeatureCollection', features: feats.concat(extra)});
  map.setPaintProperty('ev-dots', 'icon-opacity', ['*', ['get','o'], 0.35]);
}

function fitConnections(e){
  const b = new maplibregl.LngLatBounds([e.lon, e.lat], [e.lon, e.lat]);
  for (const l of connLinks) if (l.lat !== null) b.extend([l.lon, l.lat]);
  map.fitBounds(b, {padding: 60, maxZoom: 9});
}

// open a person by Wikipedia title even when their birth year isn't loaded: look up birth and birthplace on Wikidata
async function openPerson(name, btn){
  const fallback = () => { location.href = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(name.replace(/ /g, '_')); };
  try {
    if (btn) btn.disabled = true;
    const api = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=claims|sitelinks|labels&languages=en';
    const j = await (await fetch(api + '&sites=enwiki&titles=' + encodeURIComponent(name))).json();
    const ent = Object.values(j.entities || {})[0]; if (!ent || !ent.claims) return fallback();
    const val = p => ent.claims[p] && ent.claims[p][0].mainsnak.datavalue && ent.claims[p][0].mainsnak.datavalue.value;
    const born = val('P569'), bp = val('P19');
    const y = born ? yr(born.time.replace(/^\+/, '')) : year;
    let lat = null, lon = null;
    if (bp && bp.id){
      const k = await (await fetch(api + '&ids=' + bp.id)).json();
      const c = k.entities[bp.id].claims.P625; const v = c && c[0].mainsnak.datavalue && c[0].mainsnak.datavalue.value;
      if (v){ lat = v.latitude; lon = v.longitude; }
    }
    if (lat === null) return fallback();
    openLink({qid: ent.id, t: (ent.labels.en && ent.labels.en.value) || name, y, lat, lon, cat: 'people', human: true,
      sl: Object.keys(ent.sitelinks || {}).length, article: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(name.replace(/ /g, '_'))});
  } catch { fallback(); }
}

function openLink(l){
  if (!l || l.lat === null) return;
  const id = 'wd-' + l.qid;
  if (!byId(id)){
    extraEvents.push({id, qid: l.qid, t: l.t, y: l.y ?? year, lat: l.lat, lon: l.lon, trust:'wiki', sl: l.sl,
      cat: l.cat || catForLink(l), type: l.human ? 'Born (shown at birthplace)' : l.rel, article: l.article});
    if (extraEvents.length > 200) extraEvents.shift();
  }
  select(id, true);
}

// ---- add a memory ----------------------------------------------------------
function setAdding(on){
  adding = on; $('addBtn').setAttribute('aria-pressed', on);
  map.getCanvas().style.cursor = on ? 'crosshair' : '';
  if (on){ sel = null; refresh(); $('panel').innerHTML = '<h2 style="font-size:24px">Add a memory</h2><p>Click the spot on the map where it happened. Zoom in first for a precise spot.</p><button class="ghost" id="cancelAdd">Cancel</button>'; $('cancelAdd').onclick = () => setAdding(false); }
  else refresh();
}
$('addBtn').onclick = () => setAdding(!adding);
function openAdd(lat, lon){
  $('panel').innerHTML = `<h2 style="font-size:24px">Add a memory</h2><form id="af">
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
    Store.addMemory({id, t:$('at').value.trim() || 'Untitled', y:+$('ay').value || year, lat, lon, trust:tr, type:'Memory', cat:'memory',
      by:'You', mine:true, d:$('ad').value.trim(), src: s ? [[s, s]] : []});
    adding = false; $('addBtn').setAttribute('aria-pressed','false'); map.getCanvas().style.cursor = '';
    select(id);
  };
}

// ---- legend (trust levels) --------------------------------------------------
trace('building legend');
buildFilters();
$('legend').innerHTML = Object.entries(TRUST).map(([k,v]) => `<button class="chip" data-k="${k}" aria-pressed="true">${dot(k)}${v.name}</button>`).join('');
$('legend').onclick = e => { const b = e.target.closest('.chip'); if (!b) return;
  show[b.dataset.k] = !show[b.dataset.k]; b.setAttribute('aria-pressed', show[b.dataset.k]); refresh(); updateStatus(); };

// ---- place search: OpenStreetMap Nominatim, with Photon as a backup ----------
async function geocode(q){
  const tryJSON = async (url) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), 8000);
    try { const r = await fetch(url, {signal:c.signal}); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
  try {
    const [hit] = await tryJSON('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q));
    if (hit){ const bb = hit.boundingbox.map(Number); return [[bb[2], bb[0]], [bb[3], bb[1]]]; }
  } catch (err){ console.warn('Nominatim:', err); }
  const j = await tryJSON('https://photon.komoot.io/api/?limit=1&q=' + encodeURIComponent(q));
  const f = j.features && j.features[0]; if (!f) return null;
  if (f.properties.extent){ const [w, n, e, s] = f.properties.extent; return [[w, s], [e, n]]; }
  const [lon, lat] = f.geometry.coordinates; return [[lon - .05, lat - .05], [lon + .05, lat + .05]];
}
$('searchForm').onsubmit = async ev => {
  ev.preventDefault();
  const q = $('searchBox').value.trim(); if (!q) return;
  status('Finding ' + q + '…');
  try {
    const box = await geocode(q);
    if (!box){ status('No place found for “' + q + '”'); return; }
    map.fitBounds(box, {maxZoom: 13, padding: 40});
    $('searchBox').blur();
  } catch (err){ console.warn(err); status('Place search is unavailable right now. Try again in a minute.'); }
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
trace('drawing ticks');
drawTicks(); new ResizeObserver(drawTicks).observe($('ticks'));
trace('ticks done');
function syncYear(){ slider.value = toVal(year); $('yearInput').value = year; $('yearBig').textContent = fmtY(year); }
function yearChanged(){ refresh(); loadData(); loadLocal(); writeHash(); }
slider.oninput = () => { year = Math.min(TODAY, toYear(+slider.value)); $('yearInput').value = year; yearChanged(); };
$('yearInput').onchange = () => { const v = parseInt($('yearInput').value, 10); if (isNaN(v)) return; year = Math.max(-3000, Math.min(TODAY, v)); syncYear(); yearChanged(); };
$('win').onchange = () => { refresh(); loadData(); loadLocal(); };
let playing = null, playingNow = false;
function stopPlay(){ clearInterval(playing); playing = null; playingNow = false; $('play').textContent = '▶'; $('play').setAttribute('aria-label','Play through time'); loadData(); loadLocal(); }
$('play').onclick = () => {
  if (playing) return stopPlay();
  if (+slider.value >= 1000) slider.value = 0;
  playingNow = true; $('play').textContent = '❚❚'; $('play').setAttribute('aria-label','Pause');
  playing = setInterval(() => {
    const v = Math.min(1000, +slider.value + 1); slider.value = v;
    year = Math.min(TODAY, toYear(v)); $('yearInput').value = year; refresh(); loadData(); writeHash();
    if (v >= 1000) stopPlay();
  }, 120);
};
document.addEventListener('keydown', e => { if (e.key === 'Escape'){ if (adding) setAdding(false); else if (sel){ sel = null; clearConnections(); refresh(); } } });

syncYear();

// ---- hooks used by explore.js (search, Surprise me, tours, gallery) ----------
window.HM = {
  map, select, esc, fmtY, CATS,
  get year(){ return year; },
  setYear(y){ year = Math.max(-3000, Math.min(TODAY, Math.round(y))); syncYear(); yearChanged(); },
  allEvents, inView, byId,
  open(item){ openLink(item); },               // {qid, t, y, lat, lon, human, rel, article, sl}
  showSteps(steps){ drawStops(steps.map((s, n) => ({c: [s.lon, s.lat], label: `${n + 1}. ${s.label}`})), []); },
  clearSteps(){ clearConnections(); },
  status
};
trace('app.js init finished');
})();
