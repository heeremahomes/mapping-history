// Michigan Historical Markers: the state's ~1,800 roadside markers, with their plaque text.
// Loaded only when the map is over Michigan. They compete for space like the Wikidata pins
// (so zoomed out shows the biggest stories), but carry the green "sourced" ring.
(function(){
  'use strict';
  const SRC_URL = 'https://gis-michigan.opendata.arcgis.com/datasets/midnr::michigan-historical-markers-3';
  let list = [], state = 'idle', onLoad = null;
  const BOX = {s: 41.4, n: 48.4, w: -90.6, e: -82.1};

  function overMichigan(map){
    if (map.getZoom() < 5) return false;
    const b = map.getBounds();
    return !(b.getNorth() < BOX.s || b.getSouth() > BOX.n || b.getEast() < BOX.w || b.getWest() > BOX.e);
  }
  async function maybeLoad(map){
    if (state !== 'idle' || !overMichigan(map)) return;
    state = 'loading';
    try {
      const res = await fetch('data/markers.json', {cache: 'no-cache'});
      if (!res.ok) throw new Error(res.status);
      const j = await res.json();
      list = j.markers.map(([id, t, y, lat, lon, cat, d, city]) => ({
        id: 'mhm-' + id, t, y, lat, lon, cat, d: d + (city ? ` (${city})` : ''),
        trust: 'ok', pool: true, sl: 9, type: 'Historical marker',
        src: [['Michigan Historical Marker ' + id + ', Michigan History Center', SRC_URL]]}));
      state = 'ready';
      if (onLoad) onLoad();
    } catch { state = 'idle'; }
  }
  window.Markers = {list: () => list, maybeLoad, set onLoad(f){ onLoad = f; }, ready: () => state === 'ready'};
})();
