// IndexedDB helper for persistent offline/local storage of full audio projects and base64 payloads
// Standard localStorage has a 5MB limit which causes full audio tracks (~2-5MB each) to be truncated or lost.
// IndexedDB supports hundreds of megabytes of audio storage.

const DB_NAME = 'LyriaAudioDB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

export const openAudioDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveProjectsToIndexedDB = async (projects: any[], allowOverwrite = true): Promise<boolean> => {
  try {
    if (!Array.isArray(projects)) return false;
    const db = await openAudioDB();
    
    let projectsToSave = projects;
    if (!allowOverwrite) {
      try {
        const txRead = db.transaction(STORE_NAME, 'readonly');
        const storeRead = txRead.objectStore(STORE_NAME);
        const getReq = storeRead.get('lyria_projects');
        const existing = await new Promise<any[]>((resolve) => {
          getReq.onsuccess = () => resolve(getReq.result || []);
          getReq.onerror = () => resolve([]);
        });
        
        if (Array.isArray(existing) && existing.length > 0) {
          const existingMap = new Map<string, any>();
          existing.forEach(p => { if (p && p.id) existingMap.set(p.id, p); });
          
          projects.forEach(incomingP => {
            if (!incomingP || !incomingP.id) return;
            const existingP = existingMap.get(incomingP.id);
            if (!existingP) {
              existingMap.set(incomingP.id, incomingP);
            } else {
              const resMap = new Map<string, any>();
              (existingP.results || []).forEach((r: any) => { if (r && r.id) resMap.set(r.id, r); });
              (incomingP.results || []).forEach((r: any) => {
                if (!r || !r.id) return;
                const existingR = resMap.get(r.id);
                if (!existingR) {
                  resMap.set(r.id, r);
                } else {
                  const bestBase64 = (r.audioBase64 && r.audioBase64 !== '[omitted]' && r.audioBase64.length > 50)
                    ? r.audioBase64
                    : (existingR.audioBase64 && existingR.audioBase64 !== '[omitted]' && existingR.audioBase64.length > 50)
                      ? existingR.audioBase64
                      : r.audioBase64 || existingR.audioBase64;
                  resMap.set(r.id, { ...existingR, ...r, audioBase64: bestBase64 });
                }
              });
              existingMap.set(incomingP.id, {
                ...existingP,
                ...incomingP,
                results: Array.from(resMap.values())
              });
            }
          });
          projectsToSave = Array.from(existingMap.values());
        }
      } catch (e) {
        console.warn('[Audio Storage] Failed to merge with existing IndexedDB data:', e);
      }
    }

    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(projectsToSave, 'lyria_projects');
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) {
    console.warn('[Audio Storage] Failed to write projects to IndexedDB:', e);
    return false;
  }
};

export const loadProjectsFromIndexedDB = async (): Promise<any[] | null> => {
  try {
    const db = await openAudioDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get('lyria_projects');
    return new Promise((resolve) => {
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
    });
  } catch (e) {
    console.warn('[Audio Storage] Failed to load projects from IndexedDB:', e);
    return null;
  }
};
