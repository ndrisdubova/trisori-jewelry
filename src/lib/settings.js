// Site settings managed in the admin: maintenance mode and the admin's theme.
import { read, update, useStored } from './db.js';

const KEY = 'trisori:settings';
export const DEFAULT_SETTINGS = Object.freeze({
  maintenance: false,
  adminTheme: 'light',
  adminSidebarCollapsed: false, // on large screens, the admin sidebar shows only the logo and icons
});

const withDefaults = (s) =>
  s === DEFAULT_SETTINGS
    ? s
    : {
        ...DEFAULT_SETTINGS,
        ...s,
      };

let lastRaw;
let lastValue;
// Same object while nothing changed, so React hooks don't re-render needlessly.
function current() {
  const raw = read(KEY, DEFAULT_SETTINGS);
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastValue = withDefaults(raw);
  }
  return lastValue;
}

export const getSettings = current;

export function useSettings() {
  useStored(KEY, DEFAULT_SETTINGS); // re-render on change
  return current();
}

export const updateSettings = (patch) => update(KEY, DEFAULT_SETTINGS, (s) => ({ ...withDefaults(s), ...patch }));
