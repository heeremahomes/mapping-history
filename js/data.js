// Loads the prebuilt event dataset (data/manifest.json + data/e/<bucket>.json).
// Buckets are fetched only for the years you're looking at, and kept in memory.
(function(){
  'use strict';
  let manifest = null, manifestPromise = null;
  const loaded = new Map();   // bucket file -> array of event objects
  const pending = new Map();  // bucket file -> promise

  function loadManifest(){
    if (manifest) return Promise.resolve(manifest);
    if (manifestPromise) return manifestPromise;
    manifestPromise = fetch('data/manifest.json', {cache: 'no-cache'}) // always check for a newer build (cheap: the server answers 'not modified')
      .then(r => { if (!r.ok) throw new Error('No dataset yet (' + r.status + ')'); return r.json(); })
      .then(m => { manifest = m; return m; })
      .catch(err => { manifestPromise = null; throw err; });
    return manifestPromise;
  }

  function toEvent(r){
    const cat = manifest.categories[r[5]];
    const type = manifest.types[r[6]] || '';
    const title = r[8] === 1 ? r[1] : (r[8] || null);
    return {
      id: 'wd-Q' + r[0], qid: 'Q' + r[0], t: r[1], y: r[2], lat: r[3], lon: r[4],
      cat: cat ? cat.key : 'other', type: cat && cat.key === 'people' ? ('Born' + (type ? ' · ' + type : '')) : (type || (cat ? cat.name : '')),
      sl: r[7], trust: 'wiki',
      article: title ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')) : null
    };
  }

  function loadBucket(b){
    if (loaded.has(b.file)) return Promise.resolve(loaded.get(b.file));
    if (pending.has(b.file)) return pending.get(b.file);
    const p = fetch('data/' + b.file + '?b=' + encodeURIComponent(manifest.built))
      .then(r => { if (!r.ok) throw new Error(b.file + ' ' + r.status); return r.json(); })
      .then(rows => { const ev = rows.map(toEvent); loaded.set(b.file, ev); pending.delete(b.file); return ev; })
      .catch(err => { pending.delete(b.file); throw err; });
    pending.set(b.file, p);
    return p;
  }

  // All dataset events whose year falls in [y0, y1]. deep = also the obscure pins (when zoomed in).
  async function range(y0, y1, deep){
    const m = await loadManifest();
    const need = m.buckets.filter(b => b.to > y0 && b.from <= y1);
    const jobs = need.map(b => loadBucket(b));
    if (deep) for (const b of need) if (b.deepFile && b.deepCount) jobs.push(loadBucket({file: b.deepFile}));
    const lists = await Promise.all(jobs);
    const out = [];
    for (const list of lists) for (const e of list) if (e.y >= y0 && e.y <= y1) out.push(e);
    return out;
  }

  // Quick synchronous view of whatever is already loaded (used while new buckets download)
  function rangeLoaded(y0, y1, deep){
    const out = [];
    for (const [file, list] of loaded) { if (!deep && file.startsWith('x/')) continue; for (const e of list) if (e.y >= y0 && e.y <= y1) out.push(e); }
    return out;
  }

  window.Dataset = {
    loadManifest, range, rangeLoaded,
    categories: () => manifest ? manifest.categories : [],
    info: () => manifest ? {built: manifest.built, total: manifest.total, deepTotal: manifest.deepTotal || 0, counts: manifest.counts} : null
  };
})();
