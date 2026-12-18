import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { KEYS, mergeGuestCartInto } from '../lib/keys.js';
import { load, remove, save } from '../lib/storage.js';
import { sha256 } from '../lib/sha256.js';
import { EMAIL_RE } from '../lib/format.js';
import { subscribe } from '../lib/db.js';
import { clearStaleAdminSession, endAdminSession, isAdminEmail, signInAsAdmin } from '../admin/auth.js';

// Accounts are kept in this browser until the admin side exists.
// Passwords are never stored in plain text: we keep a salted SHA-256 hash.
const AuthContext = createContext(null);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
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
  const record = email && load(KEYS.users, {})[email];
  return record ? publicUser(record) : null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(restoreSession);

  // The admin can sign in or out from /admin too: follow those changes here.
  useEffect(
    () =>
      subscribe((e) => {
        if ((e.detail ?? e.key) === KEYS.session) setUser(restoreSession());
      }),
    []
  );
  // The page someone was on when they signed out on purpose. While they are still on it,
  // protected pages send them home instead of to the login page. Cleared once they move on.
  const { pathname } = useLocation();
  const [signedOutOn, setSignedOutOn] = useState(null);
  if (signedOutOn && signedOutOn !== pathname) setSignedOutOn(null);
  const signedOut = signedOutOn !== null;

  const signUp = useCallback(async ({ name, email, password }) => {
    await pause(500);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) throw new Error('Please enter your name.');
    if (!EMAIL_RE.test(cleanEmail)) throw new Error('Please enter a valid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    const users = load(KEYS.users, {});
    if (users[cleanEmail] || isAdminEmail(cleanEmail)) throw new Error('An account with this email already exists.');
    const salt = newSalt();
    const record = {
      name: cleanName,
      email: cleanEmail,
      salt,
      hash: hash(salt, password),
      createdAt: Date.now(),
    };
    save(KEYS.users, { ...users, [cleanEmail]: record });
    endAdminSession(); // a customer is signing in: no admin rights on this device
    save(KEYS.session, cleanEmail);
    mergeGuestCartInto(cleanEmail);
    setSignedOutOn(null);
    setUser(publicUser(record));
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    await pause(500);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) throw new Error('Please enter your email and password.');
    // The admin signs in here too, as the one account with admin rights.
    if (isAdminEmail(cleanEmail)) {
      const record = await signInAsAdmin(cleanEmail, password); // locks after too many wrong passwords
      setSignedOutOn(null);
      setUser(publicUser(record));
      return;
    }
    const record = load(KEYS.users, {})[cleanEmail];
    if (!record || hash(record.salt, password) !== record.hash) {
      throw new Error('Incorrect email or password.');
    }
    endAdminSession(); // a customer is signing in: no admin rights on this device
    save(KEYS.session, cleanEmail);
    mergeGuestCartInto(cleanEmail);
    setSignedOutOn(null);
    setUser(publicUser(record));
  }, []);

  const signOut = useCallback(() => {
    endAdminSession();
    remove(KEYS.session);
    setSignedOutOn(pathname);
    setUser(null);
  }, [pathname]);

  // photo: undefined keeps the current picture, null removes it, a data URL replaces it.
  const updateProfile = useCallback(
    async ({ name, photo }) => {
      await pause(400);
      if (!user) throw new Error('You are not signed in.');
      const cleanName = name.trim();
      if (!cleanName) throw new Error('Please enter your name.');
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
