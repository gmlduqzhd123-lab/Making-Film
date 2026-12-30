// Hybrid IndexedDB media blob store for large screenshots, BGM, SFX, and teacher voice recordings.
(() => {
  const Y = window.YVM;
  const DB_NAME = 'yeopssam-making-film-v1';
  const STORE = 'blobs';
  const IDB_PREFIX = 'idb://';
  const OFFLOAD_MIN_CHARS = 16384;
  let dbPromise = null;
  let cachedBytes = 0, cachedCount = 0;

  function openDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (!dbPromise) {
      dbPromise = new Promise(resolve => {
        try {
          const req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    return dbPromise;
  }

  Y.mediaDB = {
    prefix: IDB_PREFIX,
    stats: () => ({ bytes: cachedBytes, count: cachedCount }),
    async putMany(entries) {
      if (!entries?.length) return true;
      const db = await openDB();
      if (!db) return false;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(STORE, 'readwrite');
          const store = tx.objectStore(STORE);
          const now = Date.now();
          for (const { id, dataUrl } of entries) {
            store.put({ id, dataUrl, size: dataUrl.length, updatedAt: now });
          }
          tx.oncomplete = () => { this.refreshStats(); resolve(true); };
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    },
    async getAll() {
      const db = await openDB();
      if (!db) return new Map();
      return new Promise(resolve => {
        try {
          const tx = db.transaction(STORE, 'readonly');
          const req = tx.objectStore(STORE).getAll();
          req.onsuccess = () => {
            const map = new Map();
            let bytes = 0;
            for (const row of req.result || []) {
              map.set(row.id, row.dataUrl);
              bytes += row.size || (row.dataUrl?.length || 0);
            }
            cachedBytes = bytes;
            cachedCount = map.size;
            resolve(map);
          };
          req.onerror = () => resolve(new Map());
        } catch {
          resolve(new Map());
        }
      });
    },
    async refreshStats() {
      await this.getAll();
      return this.stats();
    },
    async prune(activeIds) {
      const db = await openDB();
      if (!db) return;
      try {
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        const req = store.getAllKeys();
        req.onsuccess = () => {
          for (const key of req.result || []) {
            if (!activeIds.has(key)) store.delete(key);
          }
        };
        tx.oncomplete = () => this.refreshStats();
      } catch { /* ignore */ }
    }
  };

  Y.dehydrateProjects = projects => {
    const blobs = [];
    const activeIds = new Set();
    const slim = projects.map(raw => {
      const p = Y.clone(raw);
      const stash = (key, src) => {
        if (typeof src !== 'string') return src;
        if (src.startsWith(IDB_PREFIX)) { activeIds.add(src.slice(IDB_PREFIX.length)); return src; }
        if (!src.startsWith('data:') || src.length < OFFLOAD_MIN_CHARS) return src;
        blobs.push({ id: key, dataUrl: src });
        activeIds.add(key);
        return IDB_PREFIX + key;
      };
      (p.images || []).forEach(img => { img.src = stash(`img:${p.id}:${img.id}`, img.src); });
      if (p.logoSrc) p.logoSrc = stash(`logo:${p.id}`, p.logoSrc);
      if (p.bgm?.src) p.bgm.src = stash(`bgm:${p.id}`, p.bgm.src);
      (p.scenes || []).forEach(s => {
        if (s.sfx?.src) s.sfx.src = stash(`sfx:${p.id}:${s.id}`, s.sfx.src);
        if (s.voice?.src) s.voice.src = stash(`voice:${p.id}:${s.id}`, s.voice.src);
      });
      return p;
    });
    return { slim, blobs, activeIds };
  };

  Y.hydrateProject = (p, blobMap) => {
    if (!p || !blobMap?.size) return false;
    let restored = false;
    const resolve = src => {
      if (typeof src === 'string' && src.startsWith(IDB_PREFIX)) {
        const val = blobMap.get(src.slice(IDB_PREFIX.length));
        if (val) { restored = true; return val; }
      }
      return src;
    };
    (p.images || []).forEach(img => { img.src = resolve(img.src); });
    if (p.logoSrc) p.logoSrc = resolve(p.logoSrc);
    if (p.bgm?.src) p.bgm.src = resolve(p.bgm.src);
    (p.scenes || []).forEach(s => {
      if (s.sfx?.src) s.sfx.src = resolve(s.sfx.src);
      if (s.voice?.src) s.voice.src = resolve(s.voice.src);
    });
    return restored;
  };
})();
