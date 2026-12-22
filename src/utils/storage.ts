import {createDefaultWorkspace, createInitialStore} from '../data/presets';
import type {AppStoreData, ClassLevel, GradeDisplayMode} from '../types/result';

const LS_KEY = 'school_result_engine_v1';
const IDB_NAME = 'SchoolResultEngineDB';
const IDB_STORE = 'workspaces';
const IDB_KEY = 'app_store_v1';

function normalizeGradeMode(
  rawMode: unknown,
  legacyShow: boolean,
): GradeDisplayMode {
  if (rawMode === 'all' || rawMode === 'none_all_merit' || rawMode === 'none') {
    return rawMode;
  }
  if (rawMode === 'only_f') {
    return 'none';
  }
  return legacyShow ? 'all' : 'none';
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeStore(raw: Partial<AppStoreData> | null | undefined): AppStoreData {
  const defaults = createInitialStore();
  if (!raw) return defaults;
  const classes: ClassLevel[] = ['6', '7', '8', '9', '10'];
  const normalized = {...defaults};
  for (const c of classes) {
    if (raw[c]) {
      const defaultsWs = createDefaultWorkspace(c);
      const legacyShow = raw[c]?.showGpaAndGrade ?? defaultsWs.showGpaAndGrade;
      const mode = normalizeGradeMode(raw[c]?.gradeDisplayMode, legacyShow);
      normalized[c] = {
        ...defaultsWs,
        ...raw[c],
        schoolEstablished:
          raw[c]?.schoolEstablished ?? defaultsWs.schoolEstablished,
        schoolEiin: raw[c]?.schoolEiin ?? defaultsWs.schoolEiin,
        schoolPhone: raw[c]?.schoolPhone ?? defaultsWs.schoolPhone,
        useSections: raw[c]?.useSections ?? defaultsWs.useSections,
        showGpaAndGrade: mode === 'all',
        gradeDisplayMode: mode,
        combinedRules: {
          ...defaultsWs.combinedRules,
          ...(raw[c]?.combinedRules || {}),
        },
        classId: c,
      };
    }
  }
  return normalized;
}

export function loadStoreSync(): AppStoreData {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      return normalizeStore(JSON.parse(raw) as Partial<AppStoreData>);
    }
  } catch {
    // ignore corrupted localStorage
  }
  return createInitialStore();
}

export async function loadStoreFromIndexedDB(): Promise<AppStoreData | null> {
  try {
    const db = await openDB();
    return await new Promise<AppStoreData | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        if (req.result) {
          resolve(normalizeStore(req.result as Partial<AppStoreData>));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveStore(data: AppStoreData): Promise<void> {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
  } catch {
    // quota fallback handled by IndexedDB
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(data, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // IndexedDB unavailable in restricted environment
  }
}
