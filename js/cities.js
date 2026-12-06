// Cities that grow: a circle for each city sized by its population in the slider's year.
// Figures are Wikidata's dated population counts (mostly censuses). Between two counts the size
// is estimated by steady growth (not across gaps over 50 years); before a city's first count it isn't drawn.
(function(){
  'use strict';
  let map = null, list = null, on = true, lastYear = null;
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n);

  function popAt(pts, y){
    if (y < pts[0][0]) return null;
    for (let i = pts.length - 1; i >= 0; i--){
      if (pts[i][0] <= y){
        const a = pts[i], b = pts[i + 1];
        if (a[0] === y) return {p: a[1], near: a};
        if (!b) return {p: a[1], near: a};
        if (b[0] - a[0] > 50) return (y - a[0] <= 15) ? {p: a[1], near: a} : null;   // too long a gap to guess across
        const f = (y - a[0]) / (b[0] - a[0]);
        const p = Math.round(Math.exp(Math.log(a[1]) + f * (Math.log(b[1]) - Math.log(a[1]))));   // steady (compound) growth
        return {p, near: (y - a[0]) <= (b[0] - y) ? a : b};
      }
    }
    return null;
  }

  function update(year){
    if (year != null) lastYear = year;
    if (!map || !list || !on) return;
    const y = lastYear, feats = [];
    for (const [qid, name, lat, lon, pts] of list){
      const r = popAt(pts, y); if (!r) continue;
      feats.push({type:'Feature', geometry:{type:'Point', coordinates:[lon, lat]},
        properties:{qid, name, p: r.p, lab: fmt(r.p), ny: r.near[0], np: r.near[1], first: pts[0][0]}});
    }
    feats.sort((a, b) => b.properties.p - a.properties.p);   // big circles underneath small ones
    const src = map.getSource('cities'); if (src) src.setData({type:'FeatureCollection', features: feats});
  }

  async function init(m, before){
    map = m;
    map.addSource('cities', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
    const sq = ['sqrt', ['get', 'p']];
    map.addLayer({id:'cities-fill', type:'circle', source:'cities', paint:{
      'circle-radius': ['interpolate', ['exponential', 1.6], ['zoom'], 1, ['max', 2, ['*', sq, 0.006]], 5, ['max', 3, ['*', sq, 0.022]], 10, ['max', 4, ['*', sq, 0.09]]],
      'circle-color': '#f0a020', 'circle-opacity': 0.38, 'circle-stroke-color': '#a86a00', 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.8}}, before);
    map.addLayer({id:'cities-label', type:'symbol', source:'cities', minzoom: 5,
      filter: ['>=', ['get', 'p'], ['interpolate', ['linear'], ['zoom'], 5, 1500000, 7, 300000, 9, 40000, 11, 8000]],
      layout:{'text-field': ['concat', ['get', 'name'], ' ', ['get', 'lab']], 'text-size': 12, 'text-font': ['Noto Sans Regular'], 'text-allow-overlap': true, 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-optional': true},
      paint:{'text-color': '#7a5410', 'text-halo-color': 'rgba(255,255,255,.85)', 'text-halo-width': 1.4}}, before);
    try {
      const res = await fetch('data/cities.json?v=' + (window.HM_VERSION || ''), {cache: 'no-cache'});
      if (!res.ok) return;
      list = (await res.json()).cities || [];
      update();
    } catch {}
  }

  function setVisible(v){
    on = v;
    for (const id of ['cities-fill', 'cities-label']) if (map && map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none');
    if (v) update();
  }
  function at(point){
    if (!map || !on || !map.getLayer('cities-fill')) return null;
    const f = map.queryRenderedFeatures(point, {layers: ['cities-fill']});
    return f.length ? f[f.length - 1].properties : null;   // the smallest (top) circle
  }
  const ready = () => !!list;
  window.Cities = {init, update, setVisible, at, ready, popAt};
})();
