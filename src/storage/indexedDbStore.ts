import type { MatchHistoryRecord, PersistedAppData } from '../types';

const DB_NAME = 'hand_cricket_live_db';
const DB_VERSION = 1;
const STORE_MATCHES = 'matches';
const STORE_SNAPSHOT = 'snapshot';

interface SnapshotRow {
  id: string;
  updatedAt: number;
  data: Partial<PersistedAppData>;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MATCHES)) {
          db.createObjectStore(STORE_MATCHES, { keyPath: 'matchId' });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) {
          db.createObjectStore(STORE_SNAPSHOT, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveMatchHistoryToIndexedDb(
  record: MatchHistoryRecord
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_MATCHES, 'readwrite');
      tx.objectStore(STORE_MATCHES).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function syncAppSnapshotToIndexedDb(data: PersistedAppData): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOT, 'readwrite');
      tx.objectStore(STORE_SNAPSHOT).put({ id: 'latest', updatedAt: Date.now(), data });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadLatestSnapshotFromIndexedDb(): Promise<Partial<PersistedAppData> | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOT, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOT).get('latest');
      req.onsuccess = () => {
        const row = req.result as SnapshotRow | undefined;
        resolve(row?.data ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadMatchHistoryFromIndexedDb(limit = 50): Promise<MatchHistoryRecord[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MATCHES, 'readonly');
      const req = tx.objectStore(STORE_MATCHES).getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as MatchHistoryRecord[]) : [];
        list.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0));
        resolve(list.slice(0, limit));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function clearIndexedDbData(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_MATCHES, STORE_SNAPSHOT], 'readwrite');
      tx.objectStore(STORE_MATCHES).clear();
      tx.objectStore(STORE_SNAPSHOT).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
