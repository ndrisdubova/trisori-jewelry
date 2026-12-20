import { ONLINE, dataKey, read, update, useStored, write } from './db.js';
import { api } from './api.js';
import { adminApi } from '../admin/server.js';

const KEY = 'trisori:settings';
const MAINTENANCE_KEY = dataKey('maintenance');
export const DEFAULT_SETTINGS = Object.freeze({
  maintenance: false,
  adminTheme: 'light',
  adminSidebarCollapsed: false,
});

let lastRaw;
let lastMaintenance;
let lastValue;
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
  useStored(KEY, DEFAULT_SETTINGS);
  useStored(MAINTENANCE_KEY, false);
  return current();
}

export async function refreshSettings() {
  if (!ONLINE) return;
  write(MAINTENANCE_KEY, Boolean((await api('/settings')).maintenance));
}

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
