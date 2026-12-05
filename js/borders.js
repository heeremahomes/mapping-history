// Historical borders: the world map nearest (at or before) the year on the timeline.
// Data: historical-basemaps by André Ourednik (GPL-3.0), loaded from the jsDelivr CDN.
// Borders before modern times are approximate, and the dataset says so per country (BORDERPRECISION).
(function(){
  'use strict';
  const COMMIT = '2bc211ee968eef5706857a171e68c199ae47c80f';
  const BASE = `https://cdn.jsdelivr.net/gh/aourednik/historical-basemaps@${COMMIT}/geojson/`;
  const CREDIT_URL = 'https://github.com/aourednik/historical-basemaps';
  const SNAP = ['bc10000','bc8000','bc5000','bc4000','bc3000','bc2000','bc1500','bc1000','bc700','bc500','bc400','bc323','bc300','bc200','bc100','bc1',
    '100','200','300','400','500','600','700','800','900','1000','1100','1200','1279','1300','1400','1492','1500','1530','1600','1650','1700','1715',
    '1783','1800','1815','1880','1900','1914','1920','1930','1938','1945','1960','1994','2000','2010'];
  const yearOfSnap = s => s.startsWith('bc') ? -parseInt(s.slice(2), 10) : parseInt(s, 10);
  const cache = new Map();
  let map = null, on = true, current = null, timer = null, req = 0;

  function snapFor(year){
    let best = SNAP[0];
    for (const s of SNAP) if (yearOfSnap(s) <= year) best = s;
    return best;
  }
  // a calm, stable colour per country name
  function colorFor(name){
    let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return `hsl(${h % 360}, 45%, 55%)`;
  }

  async function load(snap){
    if (cache.has(snap)) return cache.get(snap);
    const res = await fetch(BASE + 'world_' + snap + '.geojson');
    if (!res.ok) throw new Error('borders ' + res.status);
    const gj = await res.json();
    for (const f of gj.features){
      const p = f.properties || (f.properties = {});
      p.name = p.NAME || '';
      p.c = p.name ? colorFor(p.SUBJECTO || p.name) : '#999999';
      p.rough = (p.BORDERPRECISION || 1) < 2 ? 1 : 0;
    }
    gj.features = gj.features.filter(f => f.properties.name);
    cache.set(snap, gj);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    return gj;
  }

  function addLayers(before){
    map.addSource('borders', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
    map.addLayer({id:'borders-fill', type:'fill', source:'borders', paint:{'fill-color':['get','c'], 'fill-opacity':0.13}}, before);
    // rough (less certain) borders are drawn fainter
    map.addLayer({id:'borders-line', type:'line', source:'borders', paint:{'line-color':'#5a4a3a', 'line-width':['interpolate',['linear'],['zoom'],1,0.6,6,1.4],
      'line-opacity':['case',['==',['get','rough'],1],0.3,0.6]}}, before);
    map.addLayer({id:'borders-label', type:'symbol', source:'borders', layout:{
      'text-field':['get','name'], 'text-font':['Noto Sans Regular'], 'text-size':['interpolate',['linear'],['zoom'],1,10,6,14],
      'text-max-width':8, 'text-transform':'none', 'symbol-placement':'point', 'text-padding':6},
      paint:{'text-color':'#4a3a2a', 'text-halo-color':'rgba(255,255,255,0.85)', 'text-halo-width':1.4, 'text-opacity':0.85}}, before);
  }

  function setVisible(v){
    on = v;
    for (const id of ['borders-fill','borders-line','borders-label']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none');
    note();
  }
  function note(){
    const el = document.getElementById('bordersNote'); if (!el) return;
    el.innerHTML = on && current ? `Borders: world in ${current.startsWith('bc') ? current.slice(2) + ' BCE' : current} · <a href="${CREDIT_URL}" target="_blank" rel="noopener">historical-basemaps</a>` : '';
  }

  function update(year){
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!on || !map || !map.getSource('borders')) return;
      const snap = snapFor(year);
      if (snap === current) return;
      const my = ++req;
      try {
        const gj = await load(snap);
        if (my !== req) return;
        map.getSource('borders').setData(gj); current = snap; note();
      } catch (err){ console.warn('Borders:', err); }
    }, 250);
  }

  // what land a point was part of, for the click popup
  function at(point){
    if (!on || !map.getLayer('borders-fill')) return null;
    const f = map.queryRenderedFeatures(point, {layers:['borders-fill']})[0];
    return f ? f.properties : null;
  }

  window.Borders = {
    init(m, before){ map = m; addLayers(before); },
    update, setVisible, at, isOn: () => on,
    snapLabel: () => current
  };
})();
