// Saves your own memories and comments in this browser (localStorage).
// This is the stand-in for a real shared database, which comes later
// with accounts, contributor applications and public comments.
(function(){
  const KEY = 'historyMapped.v1';
  function load(){
    try { return JSON.parse(localStorage.getItem(KEY)) || {memories:[], comments:{}}; }
    catch { return {memories:[], comments:{}}; }
  }
  let data = load();
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} }

  window.Store = {
    memories(){ return data.memories; },
    addMemory(m){ data.memories.push(m); save(); },
    removeMemory(id){ data.memories = data.memories.filter(m => m.id !== id); save(); },
    comments(id){ return data.comments[id] || []; },
    addComment(id, c){ (data.comments[id] = data.comments[id] || []).push(c); save(); },
    exportJSON(){ return JSON.stringify(data, null, 2); }
  };
})();
