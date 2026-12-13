import { createInitialAppState, DEMO_LESSONS } from '../data/demoData';
import type { AppState } from '../types';

const LS_KEY = 'shatir_exam_pwa_state_v1';
const IDB_NAME = 'shatir_offline_db';
const IDB_STORE = 'app_state';
const IDB_KEY = 'singleton';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIndexedDB(state: AppState): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readFromIndexedDB(): Promise<AppState | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result as AppState | undefined;
        resolve(val && Array.isArray(val.children) && Array.isArray(val.lessons) ? val : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadInitialStateSync(): AppState {
  if (typeof window === 'undefined') {
    return createInitialAppState();
  }
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.children) && Array.isArray(parsed.lessons)) {
        const demoMap = new Map(DEMO_LESSONS.map((d) => [d.id, d]));
        const upgradedLessons = parsed.lessons.map((l) => {
          const freshDemo = l.isDemo ? demoMap.get(l.id) : undefined;
          return freshDemo ? { ...freshDemo, ...l, storyHook: freshDemo.storyHook, interactiveSlides: freshDemo.interactiveSlides } : l;
        });
        const existingIds = new Set(upgradedLessons.map((l) => l.id));
        const missingDemoLessons = DEMO_LESSONS.filter((d) => !existingIds.has(d.id));
        return {
          ...createInitialAppState(),
          ...parsed,
          lessons: [...upgradedLessons, ...missingDemoLessons],
        };
      }
    }
  } catch {
    // Fallback to initial demo state
  }
  return createInitialAppState();
}

export function persistState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // Quota fallback handled by IndexedDB
  }
  void writeToIndexedDB(state);
}
