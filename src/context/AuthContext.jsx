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

// Accounts. With the server they are in the database: the server checks passwords and gives a
// token this browser keeps. Without it they are kept in this browser, passwords as a salted hash.
const AuthContext = createContext(null);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// Customers are signed out 5 hours after signing in (the admin too, see admin/auth.js). With the
// server, its token also stops working then.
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
    if (since === null) startClock(); // signed in before this rule: their 5 hours start now
    else if (Date.now() - since > SESSION_HOURS * 3600_000) {
      endCustomerSession();
      return null;
    }
  }
  if (ONLINE) {
    const me = load(KEYS.me, null);
    // A customer needs their token; the admin's session is checked by clearStaleAdminSession.
    if (!me || me.email !== email || (!isAdminEmail(email) && !customerToken())) return null;
    return publicUser(me);
  }
  const record = load(KEYS.users, {})[email];
  return record ? publicUser(record) : null;
}

// The server's answer to a failed sign-in or sign-up, as a message the website can translate.
function serverError(err, fallback) {
  if (!(err instanceof ApiError)) return new Error('We couldn’t reach our server. Please check your connection and try again.');
  // 4 wrong passwords lock the account for 5 minutes (the server says how many are left).
  if (err.status === 429) {
    return err.data?.minutes
      ? lockedMessage(err.data.minutes)
      : new Error('Too many attempts. Please wait 15 minutes and try again.'); // too many from this visitor
  }
  if (err.data?.reason === 'exists') return new Error('An account with this email already exists.');
  if (err.data?.reason === 'wrong') return new Error('Incorrect email or password.');
  return new Error(fallback);
}

// With the server: who is signed in (session), their profile (me) and their token.
function startCustomerSession(answer) {
  saveCustomerToken(answer);
  write(KEYS.me, answer.user);
  save(KEYS.session, answer.user.email);
  startClock();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(restoreSession);

  // Signed in for 5 hours: check every half minute, so an open page signs out on time too.
  useEffect(() => {
    if (!user) return undefined;
    const timer = setInterval(() => {
      if (!restoreSession()) setUser(null);
    }, 30_000);
    return () => clearInterval(timer);
  }, [user]);

  // The admin can sign in or out from /admin too: follow those changes here.
  useEffect(
    () =>
      subscribe((e) => {
        const key = e.detail ?? e.key;
        if (key === KEYS.session || key === KEYS.me) setUser(restoreSession());
      }),
    []
  );

  // With the server: refresh the profile (and saved address) once per visit; a token the server
  // no longer accepts signs the customer out.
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

  // The page someone was on when they signed out on purpose. While they are still on it,
  // protected pages send them home instead of to the login page. Cleared once they move on.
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
      endAdminSession(); // a customer is signing in: no admin rights on this device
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
    // The admin signs in here too, as the one account with admin rights.
    if (isAdminEmail(cleanEmail)) {
      const record = await signInAsAdmin(cleanEmail, password); // locks after too many wrong passwords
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
      accountGuard.check(cleanEmail); // 4 wrong passwords lock the account for 5 minutes
      await pause(500);
      record = load(KEYS.users, {})[cleanEmail];
      if (!record || hash(record.salt, password) !== record.hash) {
        accountGuard.fail(cleanEmail); // throws once the account is locked
        throw new Error('Incorrect email or password.');
      }
      accountGuard.clear(cleanEmail);
      endAdminSession(); // a customer is signing in: no admin rights on this device
      save(KEYS.session, cleanEmail);
      startClock();
    }
    mergeGuestCartInto(cleanEmail);
    setSignedOutOn(null);
    setUser(publicUser(record));
  }, []);

  const signOut = useCallback(() => {
    endAdminSession();
    endCustomerSession();
    setSignedOutOn(pathname);
    setUser(null);
  }, [pathname]);

  // photo: undefined keeps the current picture, null removes it, a data URL replaces it.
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
    () => ({ user, signedOut, signIn, signUp, signOut, updateProfile }),
    [user, signedOut, signIn, signUp, signOut, updateProfile]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
