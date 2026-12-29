import { useEffect } from 'react';
import { ONLINE } from './db.js';
import { refreshCatalog } from './catalog.js';
import { refreshSettings } from './settings.js';

export default function useServerSync() {
  useEffect(() => {
    if (!ONLINE) return undefined;
    let last = 0;
    const sync = () => {
      if (Date.now() - last < 30_000) return;
      last = Date.now();
      refreshCatalog().catch(() => {});
      refreshSettings().catch(() => {});
    };
    sync();
    const onVisible = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
}
