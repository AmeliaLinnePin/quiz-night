// A stand-in for the Claude artifact platform, for running the app on your
// own computer. dev/serve.py adds it to the page; it is never uploaded.
//
// The "database" lives in this browser's localStorage, so two tabs on the
// same computer share it: open one tab as the host and one as a player.
//
//   http://localhost:8765/?u=host   an Editor: can host, edit and upload
//   http://localhost:8765/?u=p1     a player (any name other than "host")
//
// Only the parts of the platform API this app uses are here.

(() => {
  const userId = new URLSearchParams(location.search).get('u') || 'host';
  const isHost = userId === 'host';
  const STORAGE_KEY = 'mockdb';

  const load = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  const save = (data) => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

  // Listeners re-run whenever anything changes, here or in another tab.
  const listeners = new Set();
  const notifyAll = () => listeners.forEach((listener) => listener());
  addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) notifyAll();
  });

  const docSnapshot = (path, data) => ({
    id: path.split('/').pop(),
    exists: data !== undefined,
    data: () => data,
  });

  const querySnapshot = (docs) => ({ docs, size: docs.length, empty: !docs.length });

  function doc(path) {
    return {
      id: path.split('/').pop(),
      path,
      get: async () => docSnapshot(path, load()[path]),
      set: async (value) => {
        const data = load();
        data[path] = JSON.parse(JSON.stringify(value));
        save(data);
        setTimeout(notifyAll);
      },
      delete: async () => {
        const data = load();
        delete data[path];
        save(data);
        setTimeout(notifyAll);
      },
      onSnapshot(onNext) {
        const listener = () => onNext(docSnapshot(path, load()[path]));
        listeners.add(listener);
        setTimeout(listener);
        return () => listeners.delete(listener);
      },
    };
  }

  /** A collection, optionally filtered with where(field, '==', value). */
  function collection(path, filters = []) {
    const depth = path.split('/').length + 1;
    const run = () => {
      const data = load();
      const docs = Object.keys(data)
        .filter((key) => key.startsWith(path + '/') && key.split('/').length === depth)
        .filter((key) => filters.every(([field, value]) => data[key][field] === value))
        .map((key) => docSnapshot(key, data[key]));
      return querySnapshot(docs);
    };
    return {
      where: (field, _op, value) => collection(path, [...filters, [field, value]]),
      get: async () => run(),
      onSnapshot(onNext) {
        const listener = () => onNext(run());
        listeners.add(listener);
        setTimeout(listener);
        return () => listeners.delete(listener);
      },
    };
  }

  const db = { doc, collection };

  const user = {
    id: async () => userId,
    canEdit: async () => isHost,
    can: async () => true,
  };

  // Uploads go to dev/serve.py, which keeps them in dev/uploads/.
  const assets = isHost ? {
    upload: async (file) => {
      const id = 'local-' + Math.random().toString(36).slice(2, 10);
      const response = await fetch('/_blob/' + id, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      if (!response.ok) throw new Error('Upload failed. Is dev/serve.py running?');
      return { id, url: '/_blob/' + id, sizeBytes: file.size, contentType: file.type };
    },
  } : null;

  // No room: the app falls back to polling the database.
  const features = { db, user, assets, room: null };
  window.claude = { use: async (name) => features[name] ?? null };
})();
