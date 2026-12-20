// Site settings managed in the admin: maintenance mode and the admin's own preferences (theme,
// sidebar). With the server, maintenance mode is saved there, so it applies to every visitor;
// the admin's preferences stay in this browser.
import { ONLINE, dataKey, read, update, useStored, write } from './db.js';
import { api } from './api.js';
import { adminApi } from '../admin/server.js';

const KEY = 'trisori:settings';
const MAINTENANCE_KEY = dataKey('maintenance'); // with the server: its copy of maintenance mode
export const DEFAULT_SETTINGS = Object.freeze({
  maintenance: false,
  adminTheme: 'light',
  adminSidebarCollapsed: false, // on large screens, the admin sidebar shows only the logo and icons
});

let lastRaw;
let lastMaintenance;
let lastValue;
// Same object while nothing changed, so React hooks don't re-render needlessly.
function current() {
  const raw = read(KEY, DEFAULT_SETTINGS);
  const maintenance = ONLINE ? read(MAINTENANCE_KEY, false) : undefined;
  if (raw !== lastRaw || maintenance !== lastMaintenance) {
    lastRaw = raw;
    lastMaintenance = maintenance;
    lastValue = { ...DEFAULT_SETTINGS, ...raw, ...(ONLINE ? { maintenance: Boolean(maintenance) } : {}) };
  }
  return lastValue;
}

export const getSettings = current;

export function useSettings() {
  useStored(KEY, DEFAULT_SETTINGS); // re-render on change
  useStored(MAINTENANCE_KEY, false);
  return current();
}

export async function refreshSettings() {
  if (!ONLINE) return;
  write(MAINTENANCE_KEY, Boolean((await api('/settings')).maintenance));
}

// Maintenance mode goes to the server (and throws if it can't be saved); the rest stays here.
export async function updateSettings(patch) {
  const { maintenance, ...local } = patch;
  if (Object.keys(local).length) update(KEY, DEFAULT_SETTINGS, (s) => ({ ...DEFAULT_SETTINGS, ...s, ...local }));
  if (maintenance === undefined) return;
  if (!ONLINE) {
    update(KEY, DEFAULT_SETTINGS, (s) => ({ ...DEFAULT_SETTINGS, ...s, maintenance }));
    return;
  }
  const saved = await adminApi('/admin/settings', { method: 'PATCH', body: { maintenance } });
  write(MAINTENANCE_KEY, Boolean(saved.maintenance));
}
