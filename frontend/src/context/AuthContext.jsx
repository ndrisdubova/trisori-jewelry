import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { KEYS, mergeGuestCartInto } from '../lib/keys.js';
import { load, remove, save } from '../lib/storage.js';
import { sha256 } from '../lib/sha256.js';
import { EMAIL_RE } from '../lib/format.js';
import { ONLINE, subscribe, write } from '../lib/db.js';
import { ApiError, api, customerToken, forgetCustomerToken, saveCustomerToken } from '../lib/api.js';
import {
  accountGuard,
  clearStaleAdminSession,
  endAdminSession,
  isAdminEmail,
  lockedMessage,
  signInAsAdmin,
} from '../admin/auth.js';
import { adminApi, serverToken } from '../admin/server.js';

const AuthContext = createContext(null);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const SESSION_HOURS = 5;
const SINCE_KEY = 'trisori:session-since';
const startClock = () => save(SINCE_KEY, Date.now());

function endCustomerSession() {
  remove(KEYS.session);
  remove(SINCE_KEY);
  if (ONLINE) {
    forgetCustomerToken();
    remove(KEYS.me);
  }
}
const hash = (salt, password) => sha256(`${salt}:${password}`);
const newSalt = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

const publicUser = ({ name, email, createdAt, photo }) => ({
  name,
  email,
  createdAt,
  photo: photo ?? null,
});

function restoreSession() {
  clearStaleAdminSession();
  const email = load(KEYS.session, null);
  if (!email) return null;
  if (!isAdminEmail(email)) {
    const since = load(SINCE_KEY, null);
    if (since === null) startClock();
    else if (Date.now() - since > SESSION_HOURS * 3600_000) {
      endCustomerSession();
      return null;
    }
  }
  if (ONLINE) {
    const me = load(KEYS.me, null);
    if (!me || me.email !== email || (!isAdminEmail(email) && !customerToken())) return null;
    return publicUser(me);
  }
  const record = load(KEYS.users, {})[email];
  return record ? publicUser(record) : null;
}

function serverError(err, fallback) {
  if (!(err instanceof ApiError)) return new Error('We couldn’t reach our server. Please check your connection and try again.');
  if (err.status === 429) {
    return err.data?.minutes
      ? lockedMessage(err.data.minutes)
      : new Error('Too many attempts. Please wait 15 minutes and try again.');
  }
  if (err.data?.reason === 'exists') return new Error('An account with this email already exists.');
  if (err.data?.reason === 'wrong') return new Error('Incorrect email or password.');
  if (err.data?.reason === 'invalid_link') return new Error('This link is no longer valid. Please ask for a new one.');
  return new Error(fallback);
}

function startCustomerSession(answer) {
  saveCustomerToken(answer);
  write(KEYS.me, answer.user);
  save(KEYS.session, answer.user.email);
  startClock();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(restoreSession);

  useEffect(() => {
    if (!user) return undefined;
    const timer = setInterval(() => {
      if (!restoreSession()) setUser(null);
    }, 30_000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(
    () =>
      subscribe((e) => {
        const key = e.detail ?? e.key;
        if (key === KEYS.session || key === KEYS.me) setUser(restoreSession());
      }),
    []
  );

  const email = user?.email;
  useEffect(() => {
    if (!ONLINE || !email) return;
    const admin = isAdminEmail(email);
    if (admin && !serverToken()) return;
    let alive = true;
    (admin ? adminApi('/auth/me') : api('/auth/me', { customer: true }))
      .then(({ user: fresh, address }) => {
        if (!alive) return;
        write(KEYS.me, fresh);
        if (address) write(KEYS.address(fresh.email), address);
      })
      .catch((err) => {
        if (alive && !admin && err instanceof ApiError && err.status === 401) {
          forgetCustomerToken();
          remove(KEYS.session);
          setUser(null);
        }
      });
    return () => {
      alive = false;
    };
  }, [email]);

  const { pathname } = useLocation();
  const [signedOutOn, setSignedOutOn] = useState(null);
  if (signedOutOn && signedOutOn !== pathname) setSignedOutOn(null);
  const signedOut = signedOutOn !== null;

  const signUp = useCallback(async ({ name, email: address, password }) => {
    const cleanName = name.trim();
    const cleanEmail = address.trim().toLowerCase();
    if (!cleanName) throw new Error('Please enter your name.');
    if (!EMAIL_RE.test(cleanEmail)) throw new Error('Please enter a valid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (isAdminEmail(cleanEmail)) throw new Error('An account with this email already exists.');

    let record;
    if (ONLINE) {
      let answer;
      try {
        answer = await api('/auth/signup', { method: 'POST', body: { name: cleanName, email: cleanEmail, password } });
      } catch (err) {
        throw serverError(err, 'Your account couldn’t be created. Please try again.');
      }
      endAdminSession();
      startCustomerSession(answer);
      record = answer.user;
    } else {
      await pause(500);
      const users = load(KEYS.users, {});
      if (users[cleanEmail]) throw new Error('An account with this email already exists.');
      const salt = newSalt();
      record = { name: cleanName, email: cleanEmail, salt, hash: hash(salt, password), createdAt: Date.now() };
      save(KEYS.users, { ...users, [cleanEmail]: record });
      endAdminSession();
      save(KEYS.session, cleanEmail);
      startClock();
    }
    mergeGuestCartInto(cleanEmail);
    setSignedOutOn(null);
    setUser(publicUser(record));
  }, []);

  const signIn = useCallback(async ({ email: address, password }) => {
    const cleanEmail = address.trim().toLowerCase();
    if (!cleanEmail || !password) throw new Error('Please enter your email and password.');
    if (isAdminEmail(cleanEmail)) {
      const record = await signInAsAdmin(cleanEmail, password);
      setSignedOutOn(null);
      setUser(publicUser(record));
      return;
    }
    let record;
    if (ONLINE) {
      let answer;
      try {
        answer = await api('/auth/login', { method: 'POST', body: { email: cleanEmail, password } });
      } catch (err) {
        throw serverError(err, 'Incorrect email or password.');
      }
      endAdminSession();
      startCustomerSession(answer);
      record = answer.user;
    } else {
      accountGuard.check(cleanEmail);
      await pause(500);
      record = load(KEYS.users, {})[cleanEmail];
      if (!record || hash(record.salt, password) !== record.hash) {
        accountGuard.fail(cleanEmail);
        throw new Error('Incorrect email or password.');
      }
      accountGuard.clear(cleanEmail);
      endAdminSession();
      save(KEYS.session, cleanEmail);
      startClock();
    }
    mergeGuestCartInto(cleanEmail);
    setSignedOutOn(null);
    setUser(publicUser(record));
  }, []);

  const requestPasswordReset = useCallback(async (address) => {
    const cleanEmail = address.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) throw new Error('Please enter a valid email address.');
    if (!ONLINE) throw new Error('Password reset isn’t available right now. Please contact us and we’ll help.');
    try {
      await api('/auth/forgot', { method: 'POST', body: { email: cleanEmail } });
    } catch (err) {
      throw serverError(err, 'Something went wrong. Please try again.');
    }
    return cleanEmail;
  }, []);

  const resetPassword = useCallback(async ({ email: address, token, password }) => {
    const cleanEmail = String(address ?? '').trim().toLowerCase();
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (!ONLINE) throw new Error('Password reset isn’t available right now. Please contact us and we’ll help.');
    let answer;
    try {
      answer = await api('/auth/reset', { method: 'POST', body: { email: cleanEmail, token, password } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && !err.data?.reason) {
        throw new Error('This link is no longer valid. Please ask for a new one.');
      }
      throw serverError(err, 'Your password couldn’t be changed. Please try again.');
    }
    endAdminSession();
    startCustomerSession(answer);
    mergeGuestCartInto(cleanEmail);
    setSignedOutOn(null);
    setUser(publicUser(answer.user));
  }, []);

  const signOut = useCallback(() => {
    endAdminSession();
    endCustomerSession();
    setSignedOutOn(pathname);
    setUser(null);
  }, [pathname]);

  const updateProfile = useCallback(
    async ({ name, photo }) => {
      if (!user) throw new Error('You are not signed in.');
      const cleanName = name.trim();
      if (!cleanName) throw new Error('Please enter your name.');
      if (ONLINE) {
        const body = { name: cleanName, ...(photo !== undefined ? { photo } : {}) };
        let saved;
        try {
          saved = isAdminEmail(user.email)
            ? await adminApi('/auth/me', { method: 'PATCH', body })
            : await api('/auth/me', { method: 'PATCH', body, customer: true });
        } catch (err) {
          throw serverError(err, 'Your profile couldn’t be saved. Try a smaller photo.');
        }
        write(KEYS.me, saved.user);
        setUser(publicUser(saved.user));
        return;
      }
      await pause(400);
      const users = load(KEYS.users, {});
      const record = users[user.email];
      if (!record) throw new Error('Account not found.');
      const updated = { ...record, name: cleanName };
      if (photo !== undefined) updated.photo = photo;
      if (!save(KEYS.users, { ...users, [user.email]: updated })) {
        throw new Error('Your profile couldn’t be saved. Try a smaller photo.');
      }
      setUser(publicUser(updated));
    },
    [user]
  );

  const value = useMemo(
    () => ({ user, signedOut, signIn, signUp, signOut, updateProfile, requestPasswordReset, resetPassword }),
    [user, signedOut, signIn, signUp, signOut, updateProfile, requestPasswordReset, resetPassword]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
