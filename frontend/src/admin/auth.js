import { useEffect } from 'react';
import { sha256 } from '../lib/sha256.js';
import { ONLINE, read, useStored, write } from '../lib/db.js';
import { KEYS } from '../lib/keys.js';
import { ApiError, api } from '../lib/api.js';
import { forgetServer, rememberServer, serverToken, useServerToken } from './server.js';

export const ADMIN_EMAIL = 'admin@trisori.com';
const ADMIN_HASH = '2c5200efa5a7f2109477426a309c403e8007e58df7a1a0af47669afaa56fab6f';
const ADMIN_KEY_CHECK = '1b8f5e691d19c7b29736fc0348aa002ac95ec1350bac40789f2091ab7a68d652';
const MAINTENANCE_HASH = 'a4ff77678d537f67161fe6408d38da9066cc62935b7a0b4f6eac2aabfbffff88';

const SESSION_KEY = 'trisori:admin-session';
const GUARD_KEY = 'trisori:admin-guard';
const MAX_HOURS = 5;
const IDLE_MINUTES = 30;
const MAX_ATTEMPTS = 4;
const LOCK_MINUTES = 5;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const minutes = (n) => n * 60 * 1000;

export const isAdminEmail = (email) => (email ?? '').trim().toLowerCase() === ADMIN_EMAIL;

const passwordMatches = (password) => sha256(`trisori-admin:${ADMIN_EMAIL}:${password}`) === ADMIN_HASH;
const keyFor = (password) => sha256(`trisori-admin-key:${password}`);
const keyIsValid = (key) => typeof key === 'string' && sha256(`trisori-admin-check:${key}`) === ADMIN_KEY_CHECK;

export const lockedMessage = (mins) =>
  Object.assign(new Error('Too many attempts. Please wait {minutes} minutes and try again.'), {
    vars: { minutes: Math.max(1, mins) },
  });
const lockedError = (until) => lockedMessage(Math.ceil((until - Date.now()) / 60000));

function guard(kind) {
  const all = read(GUARD_KEY, {}) ?? {};
  return { all, g: all[kind] ?? { fails: 0, lockedUntil: 0 } };
}

function assertNotLocked(kind) {
  const { g } = guard(kind);
  if (g.lockedUntil > Date.now()) throw lockedError(g.lockedUntil);
}

function recordFailure(kind) {
  const { all, g } = guard(kind);
  const fails = (g.lockedUntil && g.lockedUntil <= Date.now() ? 0 : g.fails) + 1;
  const lockedUntil = fails >= MAX_ATTEMPTS ? Date.now() + minutes(LOCK_MINUTES) : 0;
  write(GUARD_KEY, { ...all, [kind]: { fails: lockedUntil ? 0 : fails, lockedUntil } });
  if (lockedUntil) throw lockedError(lockedUntil);
}

export const accountGuard = {
  check: (email) => assertNotLocked(`account:${email}`),
  fail: (email) => recordFailure(`account:${email}`),
  clear: (email) => clearFailures(`account:${email}`),
};

function clearFailures(kind) {
  const { all } = guard(kind);
  if (all[kind]) {
    const rest = { ...all };
    delete rest[kind];
    write(GUARD_KEY, rest);
  }
}

const failurePause = (kind) => pause(400 + guard(kind).g.fails * 350);

const valid = (session, signedIn, now = Date.now()) =>
  Boolean(
    session &&
      session.email === ADMIN_EMAIL &&
      signedIn === ADMIN_EMAIL &&
      (ONLINE ? Boolean(serverToken()) : keyIsValid(session.key)) &&
      now - session.since < minutes(MAX_HOURS * 60) &&
      now - (session.lastSeen ?? session.since) < minutes(IDLE_MINUTES)
  );

function startAdminSession(password, profile) {
  const now = Date.now();
  if (ONLINE) {
    write(KEYS.me, profile);
    write(SESSION_KEY, { email: ADMIN_EMAIL, since: now, lastSeen: now });
    write(KEYS.session, ADMIN_EMAIL);
    return profile;
  }
  const users = read(KEYS.users, {});
  const saved = users[ADMIN_EMAIL];
  const record = saved
    ? { ...saved, name: saved.name === 'Admin' ? 'Administrator' : saved.name }
    : { name: 'Administrator', email: ADMIN_EMAIL, createdAt: Date.now() };
  delete record.admin;
  write(KEYS.users, { ...users, [ADMIN_EMAIL]: record });
  write(SESSION_KEY, { email: ADMIN_EMAIL, since: now, lastSeen: now, key: keyFor(password) });
  write(KEYS.session, ADMIN_EMAIL);
  return record;
}

export async function signInAsAdmin(email, password) {
  if (ONLINE) {
    await pause(400);
    let answer;
    try {
      answer = await api('/auth/login', { method: 'POST', body: { email: ADMIN_EMAIL, password } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) throw new Error('Incorrect email or password.', { cause: err });
      if (err instanceof ApiError && err.status === 429) {
        throw err.data?.minutes
          ? lockedMessage(err.data.minutes)
          : new Error('Too many attempts. Please wait 15 minutes and try again.', { cause: err });
      }
      throw new Error('We couldn’t reach our server. Please check your connection and try again.', { cause: err });
    }
    if (!isAdminEmail(email) || answer.role !== 'admin') throw new Error('Incorrect email or password.');
    rememberServer(answer);
    return startAdminSession(password, answer.user);
  }
  assertNotLocked('admin');
  await failurePause('admin');
  if (!isAdminEmail(email) || !passwordMatches(password)) {
    recordFailure('admin');
    throw new Error('Incorrect email or password.');
  }
  clearFailures('admin');
  return startAdminSession(password);
}

export const adminSignIn = (email, password) => signInAsAdmin(email, password);

export const endAdminSession = () => {
  if (read(SESSION_KEY, null)) write(SESSION_KEY, undefined);
  forgetServer();
};

export const adminSignOut = () => {
  endAdminSession();
  if (read(KEYS.session, null) === ADMIN_EMAIL) write(KEYS.session, undefined);
};

export const isAdmin = () => valid(read(SESSION_KEY, null), read(KEYS.session, null));

export function clearStaleAdminSession() {
  const session = read(SESSION_KEY, null);
  const signedIn = read(KEYS.session, null);
  if (session && !valid(session, signedIn)) endAdminSession();
  if (signedIn === ADMIN_EMAIL && !valid(session, signedIn)) write(KEYS.session, undefined);
}

export function touchAdminSession() {
  const session = read(SESSION_KEY, null);
  if (!valid(session, read(KEYS.session, null))) return;
  if (Date.now() - (session.lastSeen ?? 0) > 60 * 1000) write(SESSION_KEY, { ...session, lastSeen: Date.now() });
}

export function useIsAdmin() {
  useServerToken();
  return valid(useStored(SESSION_KEY, null), useStored(KEYS.session, null));
}

export async function verifyMaintenancePassword(password) {
  assertNotLocked('maintenance');
  await failurePause('maintenance');
  if (sha256(`trisori-maintenance:${password}`) !== MAINTENANCE_HASH) {
    recordFailure('maintenance');
    throw new Error('That password isn’t right.');
  }
  clearFailures('maintenance');
}

export function useAdminActivity() {
  useEffect(() => {
    const onActivity = () => touchAdminSession();
    const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = setInterval(clearStaleAdminSession, 20 * 1000);
    clearStaleAdminSession();
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      clearInterval(timer);
    };
  }, []);
}
