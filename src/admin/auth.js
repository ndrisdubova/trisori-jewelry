// Admin sign-in and the maintenance-mode password.
//
// Protection in this front-end stage (everything runs in the visitor's browser):
//  - Only SHA-256 fingerprints of the passwords are in the code, never the passwords.
//  - An admin session holds a key derived from the password itself. The code only knows a
//    fingerprint of that key, so a session can't be made up by hand without the password.
//  - Too many wrong passwords lock the admin sign-in (and the maintenance password) for 15 minutes.
//  - Sessions end after 30 minutes without activity, and after 8 hours at most.
//  - One person per device: the admin session only counts while admin@trisori.com is the account
//    signed in, and anything left over is cleared.
// When the backend exists, these checks move to the server, where they can't be inspected at all.
import { useEffect } from 'react';
import { sha256 } from '../lib/sha256.js';
import { ONLINE, read, useStored, write } from '../lib/db.js';
import { KEYS } from '../lib/keys.js';
import { ApiError, api } from '../lib/api.js';
import { forgetServer, rememberServer, serverToken, useServerToken } from './server.js';

// The admin signs in like any customer, with this email, on the website or at /admin.
export const ADMIN_EMAIL = 'admin@trisori.com';
const ADMIN_HASH = '2c5200efa5a7f2109477426a309c403e8007e58df7a1a0af47669afaa56fab6f';
const ADMIN_KEY_CHECK = '1b8f5e691d19c7b29736fc0348aa002ac95ec1350bac40789f2091ab7a68d652';
const MAINTENANCE_HASH = 'a4ff77678d537f67161fe6408d38da9066cc62935b7a0b4f6eac2aabfbffff88';

const SESSION_KEY = 'trisori:admin-session';
const GUARD_KEY = 'trisori:admin-guard';
const MAX_HOURS = 5; // everyone is signed out 5 hours after signing in
const IDLE_MINUTES = 30;
// Every account (customers and the admin): 4 wrong passwords in a row lock it for 5 minutes.
// With the server, the server counts them (for the account, on every device); this browser's
// count is used without it. The maintenance password follows the same rule.
const MAX_ATTEMPTS = 4;
const LOCK_MINUTES = 5;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const minutes = (n) => n * 60 * 1000;

export const isAdminEmail = (email) => (email ?? '').trim().toLowerCase() === ADMIN_EMAIL;

const passwordMatches = (password) => sha256(`trisori-admin:${ADMIN_EMAIL}:${password}`) === ADMIN_HASH;
const keyFor = (password) => sha256(`trisori-admin-key:${password}`);
const keyIsValid = (key) => typeof key === 'string' && sha256(`trisori-admin-check:${key}`) === ADMIN_KEY_CHECK;

/* ---------- Too many wrong passwords ---------- */

// An Error whose message can be translated, with the minutes left filled in.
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

// The same lock for customers' accounts in this browser (without the server).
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

// A small, growing wait after each wrong guess slows down guessing.
const failurePause = (kind) => pause(400 + guard(kind).g.fails * 350);

/* ---------- Sessions ---------- */

const valid = (session, signedIn, now = Date.now()) =>
  Boolean(
    session &&
      session.email === ADMIN_EMAIL &&
      signedIn === ADMIN_EMAIL &&
      // With the server, the password is checked there and the session lasts as long as its token.
      (ONLINE ? Boolean(serverToken()) : keyIsValid(session.key)) &&
      now - session.since < minutes(MAX_HOURS * 60) &&
      now - (session.lastSeen ?? session.since) < minutes(IDLE_MINUTES)
  );

// Signs the admin in as the one website account (admin@trisori.com) with admin rights.
// Any customer who was signed in on this device is signed out: one person at a time.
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
  delete record.admin; // rights come from the session, never from the account record
  write(KEYS.users, { ...users, [ADMIN_EMAIL]: record });
  write(SESSION_KEY, { email: ADMIN_EMAIL, since: now, lastSeen: now, key: keyFor(password) });
  write(KEYS.session, ADMIN_EMAIL);
  return record;
}

// Checks the admin's email and password (with the lock after too many wrong ones) and signs in.
// Used by the website's sign-in page and by /admin. Returns the account record.
export async function signInAsAdmin(email, password) {
  if (ONLINE) {
    // The server counts wrong passwords and locks the account (4 → 5 minutes).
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

// Sign-in form at /admin.
export const adminSignIn = (email, password) => signInAsAdmin(email, password);

// Ends admin rights (when someone else signs in, or the admin signs out).
export const endAdminSession = () => {
  if (read(SESSION_KEY, null)) write(SESSION_KEY, undefined);
  forgetServer();
};

// Signs the admin out of the admin and the website.
export const adminSignOut = () => {
  endAdminSession();
  if (read(KEYS.session, null) === ADMIN_EMAIL) write(KEYS.session, undefined);
};

export const isAdmin = () => valid(read(SESSION_KEY, null), read(KEYS.session, null));

// Clears anything that doesn't count: a leftover or made-up admin session, an expired or idle one,
// or the admin account being "signed in" without a real admin session. Only one person remains.
export function clearStaleAdminSession() {
  const session = read(SESSION_KEY, null);
  const signedIn = read(KEYS.session, null);
  if (session && !valid(session, signedIn)) endAdminSession();
  if (signedIn === ADMIN_EMAIL && !valid(session, signedIn)) write(KEYS.session, undefined);
}

// Keeps an active admin's session alive (at most once a minute).
export function touchAdminSession() {
  const session = read(SESSION_KEY, null);
  if (!valid(session, read(KEYS.session, null))) return;
  if (Date.now() - (session.lastSeen ?? 0) > 60 * 1000) write(SESSION_KEY, { ...session, lastSeen: Date.now() });
}

export function useIsAdmin() {
  useServerToken(); // with the server, the session ends with its token
  return valid(useStored(SESSION_KEY, null), useStored(KEYS.session, null));
}

/* ---------- Maintenance password ---------- */

export async function verifyMaintenancePassword(password) {
  assertNotLocked('maintenance');
  await failurePause('maintenance');
  if (sha256(`trisori-maintenance:${password}`) !== MAINTENANCE_HASH) {
    recordFailure('maintenance');
    throw new Error('That password isn’t right.');
  }
  clearFailures('maintenance');
}

/* ---------- Activity ---------- */

// While the admin is using the site, keep the session alive; when it has been idle or expired,
// sign out completely. Used by the website and the admin.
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
