// With the server: the website fetches the product list and maintenance mode when it opens, and
// again when the visitor comes back to the tab (at most every 30 seconds).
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
      refreshCatalog().catch(() => {}); // offline: the last copy stays
      refreshSettings().catch(() => {});
    };
    sync();
    const onVisible = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
}
