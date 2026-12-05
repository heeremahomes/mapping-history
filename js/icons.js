// Pin icons: the colour and symbol say what KIND of history it is,
// the ring around it says how much to TRUST it.
(function(){
  'use strict';
  const CATS = [
    {key:'war',       name:'Wars & battles',          color:'#c62828'},
    {key:'disaster',  name:'Disasters',               color:'#ef6c00'},
    {key:'politics',  name:'Politics & society',      color:'#1565c0'},
    {key:'odd',       name:'Odd stories',             color:'#7b1fa2'},
    {key:'people',    name:'Famous people born',      color:'#00897b'},
    {key:'culture',   name:'Culture & sports',        color:'#8a8a12'},
    {key:'building',  name:'Buildings & institutions', color:'#6d4c41'},
    {key:'place',     name:'Towns & cities founded',  color:'#2e7d32'},
    {key:'milestone', name:'Milestones & firsts',     color:'#b28704'},
    {key:'memory',    name:'Memories & stories',      color:'#d81b60'},
    {key:'other',     name:'Other events',            color:'#5c6bc0'},
    {key:'local',     name:'Live local extras',       color:'#78909c'},
    // retired: older data builds used a separate Michigan layer; still drawn, not listed
    {key:'michigan',  name:'Michigan local history',  color:'#455a64', hidden: true}
  ];
  const TRUST = {
    wiki: {name:'Wikipedia'},
    ok:   {name:'Sourced'},
    q:    {name:'Questionable'},
    st:   {name:'Story / memory'}
  };
  const SIZE = 64; // drawn at 2x, shows at 32 px when icon-size is 1

  function glyph(ctx, key){
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const poly = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
    const line = (x1, y1, x2, y2, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    switch (key){
      case 'war': // crossed swords
        line(-10, -11, 10, 9, 4); line(10, -11, -10, 9, 4);
        line(4, 6, 10, 0, 3); line(-4, 6, -10, 0, 3);
        line(8, 7, 12, 11, 4); line(-8, 7, -12, 11, 4);
        break;
      case 'disaster': // lightning bolt
        poly([[3, -15], [-9, 2], [-1, 2], [-4, 15], [9, -3], [1, -3]]);
        break;
      case 'politics': // flag
        line(-8, -13, -8, 14, 3);
        poly([[-7, -13], [12, -7], [-7, -1]]);
        break;
      case 'odd': // question mark
        ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 2);
        break;
      case 'people': // person
        ctx.beginPath(); ctx.arc(0, -6, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 13, 11, Math.PI, 0); ctx.closePath(); ctx.fill();
        break;
      case 'building': // columned building
        poly([[-14, -5], [0, -14], [14, -5]]);
        for (const x of [-10, -3, 4]) ctx.fillRect(x, -3, 5, 12);
        ctx.fillRect(-14, 10, 28, 4);
        break;
      case 'other': // calendar
        ctx.fillRect(-11, -9, 22, 21);
        ctx.fillStyle = '#5c6bc0'; ctx.fillRect(-8, -2, 16, 11); ctx.fillStyle = '#fff';
        for (const x of [-5, 1]) for (const y of [0, 5]) ctx.fillRect(x, y, 4, 3);
        line(-6, -13, -6, -7, 3); line(6, -13, 6, -7, 3);
        break;
      case 'culture': // trophy
        ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(10, -12); ctx.lineTo(8, -2);
        ctx.quadraticCurveTo(0, 6, -8, -2); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-11, -7, 4, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(11, -7, 4, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        ctx.fillRect(-2, 2, 4, 7); ctx.fillRect(-8, 9, 16, 4);
        break;
      case 'place': // house
        poly([[-13, -1], [0, -13], [13, -1]]);
        ctx.fillRect(-9, -1, 18, 14);
        break;
      case 'milestone': { // star
        const pts = [];
        for (let i = 0; i < 10; i++){ const r = i % 2 ? 6 : 14, a = -Math.PI / 2 + i * Math.PI / 5; pts.push([r * Math.cos(a), r * Math.sin(a) + 1]); }
        poly(pts); break;
      }
      case 'michigan': // pine tree
        poly([[0, -15], [-9, -3], [-4, -3], [-11, 7], [11, 7], [4, -3], [9, -3]]);
        ctx.fillRect(-2, 7, 4, 7);
        break;
      case 'memory': // heart
        ctx.beginPath(); ctx.moveTo(0, 12);
        ctx.bezierCurveTo(-16, 2, -12, -13, 0, -5);
        ctx.bezierCurveTo(12, -13, 16, 2, 0, 12); ctx.fill();
        break;
      default: // small dot
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw(catKey, trust, opts){
    opts = opts || {};
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const ctx = c.getContext('2d'); ctx.translate(SIZE / 2, SIZE / 2);
    const cat = CATS.find(x => x.key === catKey);
    const fill = opts.neutral ? '#90a4ae' : (cat ? cat.color : '#78909c');
    // trust ring
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2);
    if (trust === 'ok'){ ctx.fillStyle = '#0b2545'; ctx.fill(); }
    else { ctx.fillStyle = '#ffffff'; ctx.fill(); }
    if (trust === 'q' || trust === 'st'){
      ctx.lineWidth = 5; ctx.strokeStyle = trust === 'q' ? '#e09000' : '#d81b60';
      ctx.setLineDash(trust === 'q' ? [8, 5] : [1, 6]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (trust === 'ok'){ ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); }
    // body
    ctx.beginPath(); ctx.arc(0, 0, trust === 'wiki' ? 25 : 21, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
    if (!opts.neutral) { ctx.save(); const s = trust === 'wiki' ? 1 : 0.85; ctx.scale(s, s); glyph(ctx, catKey); ctx.restore(); }
    return c;
  }

  const urlCache = new Map();
  function url(catKey, trust, neutral){
    const k = catKey + '|' + trust + (neutral ? '|n' : '');
    if (!urlCache.has(k)) urlCache.set(k, draw(catKey, trust, {neutral}).toDataURL());
    return urlCache.get(k);
  }
  const imageId = (catKey, trust) => 'hm-' + catKey + '-' + trust;

  function addAll(map){
    for (const c of CATS) for (const t of Object.keys(TRUST)){
      const id = imageId(c.key, t);
      if (map.hasImage(id)) continue;
      const cv = draw(c.key, t);
      map.addImage(id, cv.getContext('2d').getImageData(0, 0, SIZE, SIZE), {pixelRatio: 2});
    }
  }

  window.HMIcons = {CATS, TRUST, draw, url, imageId, addAll};
})();
