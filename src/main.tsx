import React from 'react';
import ReactDOM from 'react-dom/client';
import { indexedDB as fakeIndexedDB, IDBKeyRange as fakeIDBKeyRange } from 'fake-indexeddb';
import { activateFallbackIndexedDB } from './db/database';
import App from './App';
import './index.css';

async function verifyNativeIndexedDB(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.indexedDB) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const req = window.indexedDB.open('__fl_idb_check__', 1);
      let settled = false;
      const finish = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      req.onsuccess = () => {
        try {
          req.result.close();
        } catch {
          // ignore
        }
        finish(true);
      };
      req.onerror = () => finish(false);
      req.onblocked = () => finish(true);
      window.setTimeout(() => finish(true), 600);
    } catch {
      resolve(false);
    }
  });
}

async function bootstrap() {
  const nativeOk = await verifyNativeIndexedDB();
  if (!nativeOk) {
    activateFallbackIndexedDB(
      fakeIndexedDB as unknown as IDBFactory,
      fakeIDBKeyRange as unknown as typeof IDBKeyRange
    );
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

bootstrap();
