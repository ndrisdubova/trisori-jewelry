import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Camera, ChevronRight, LayoutDashboard, Lock, LogOut, MapPin, Package, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import Avatar from '../components/Avatar.jsx';
import Modal, { ConfirmModal } from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, formatMoney } from '../lib/format.js';
import { resizeToSquare } from '../lib/image.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';
import { useIsAdmin } from '../admin/auth.js';

function EditProfile({ open, onClose }) {
  const { t } = useI18n();
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user.name);
  // undefined = keep current photo, null = remove, string = new photo
  const [photo, setPhoto] = useState(undefined);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const preview = photo === undefined ? user.photo : photo;
  const changed = name.trim() !== user.name || photo !== undefined;

  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      setPhoto(await resizeToSquare(file));
    } catch (err) {
      setError(t(err.message));
    }
  };

  const save = async (e) => {
    e?.preventDefault();
    if (!name.trim()) {
      setError(t('Please enter your name.'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updateProfile({ name, photo });
      showToast(t('Profile updated'));
      onClose();
    } catch (err) {
      setError(t(err.message));
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Edit profile')}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn btn--dark" onClick={save} disabled={!changed || saving}>
            {saving ? <span className="spinner" aria-hidden="true" /> : null}
            {saving ? t('Saving…') : t('Save changes')}
          </button>
        </>
      }
    >
      <form onSubmit={save} className="edit-profile">
        <div className="edit-profile__photo">
          <button
            type="button"
            className="edit-profile__avatar"
            onClick={() => fileRef.current?.click()}
            aria-label={t('Change profile photo')}
          >
            <Avatar name={name || user.name} photo={preview} size={112} key={preview ?? 'none'} />
            <span className="edit-profile__camera">
              <Camera size={16} />
            </span>
          </button>
          <div className="edit-profile__actions">
            <button type="button" className="btn btn--small btn--outline" onClick={() => fileRef.current?.click()}>
              <Camera size={15} /> {preview ? t('Change photo') : t('Add photo')}
            </button>
            {preview ? (
              <button type="button" className="text-btn text-btn--danger" onClick={() => setPhoto(null)}>
                <Trash2 size={15} /> {t('Remove')}
              </button>
            ) : null}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={choose} />
        </div>

        <label className="field">
          <span className="field__label">{t('Full name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label className="field">
          <span className="field__label">{t('Email')}</span>
          <span className="readonly">
            {user.email} <Lock size={14} />
          </span>
          <span className="small muted">{t('Your email is used to sign in and can’t be changed.')}</span>
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

export default function Account() {
  const { t } = useI18n();
  useTitle('Account');
  const { user, signOut } = useAuth();
  const { orders, savedAddress } = useStore();
  const [editing, setEditing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isAdmin = useIsAdmin();
  const spent = orders.filter((o) => !o.cancelledAt).reduce((sum, o) => sum + o.total, 0);

  return (
    <section className="section section--page">
      <div className="container container--narrow">
        <div className="profile">
          <button type="button" className="profile__avatar" onClick={() => setEditing(true)} aria-label={t('Edit profile')}>
            <Avatar name={user.name} photo={user.photo} size={104} />
          </button>
          <h1 className="h2">{user.name}</h1>
          {isAdmin ? (
            <span className="role-chip">
              <ShieldCheck size={14} /> {t('Administrator')}
            </span>
          ) : null}
          <p className="muted">{user.email}</p>
          <p className="small muted">{t('Member since {date}', { date: formatDate(user.createdAt) })}</p>
          <button type="button" className="btn btn--small btn--outline profile__edit" onClick={() => setEditing(true)}>
            <Pencil size={14} /> {t('Edit profile')}
          </button>
        </div>

        {/* The administrator isn't a customer: no orders, spending, address or payment here. */}
        {isAdmin ? null : (
          <div className="stats">
            <div>
              <strong>{orders.length}</strong>
              <span className="muted small">{t('Orders')}</span>
            </div>
            <div>
              <strong>{formatMoney(spent)}</strong>
              <span className="muted small">{t('Total spent')}</span>
            </div>
          </div>
        )}

        <div className="list-panel">
          {isAdmin ? (
            <Link to="/admin" className="list-row list-row--admin">
              <span className="list-row__icon">
                <LayoutDashboard size={18} />
              </span>
              <span className="list-row__text">
                <strong>{t('Admin panel')}</strong>
                <span className="muted small">{t('Products, orders, messages and settings')}</span>
              </span>
              <ChevronRight size={18} className="muted" />
            </Link>
          ) : (
            <>
          <Link to="/orders" className="list-row">
            <span className="list-row__icon">
              <Package size={18} />
            </span>
            <span className="list-row__text">
              <strong>{t('My orders')}</strong>
              <span className="muted small">{t('Track orders and view your history')}</span>
            </span>
            <ChevronRight size={18} className="muted" />
          </Link>
          <div className="list-row">
            <span className="list-row__icon">
              <MapPin size={18} />
            </span>
            <span className="list-row__text">
              <strong>{t('Delivery address')}</strong>
              <span className="muted small">
                {savedAddress
                  ? `${savedAddress.street}, ${savedAddress.city}`
                  : t('Saved automatically at your next checkout')}
              </span>
            </span>
          </div>
          <div className="list-row">
            <span className="list-row__icon">
              <Banknote size={18} />
            </span>
            <span className="list-row__text">
              <strong>{t('Payment')}</strong>
              <span className="muted small">{t('Cash on delivery')}</span>
            </span>
          </div>
            </>
          )}
        </div>

        <button type="button" className="btn btn--outline btn--block" onClick={() => setSigningOut(true)}>
          <LogOut size={17} /> {t('Sign out')}
        </button>
      </div>

      {editing ? <EditProfile open={editing} onClose={() => setEditing(false)} /> : null}
      <ConfirmModal
        open={signingOut}
        onClose={() => setSigningOut(false)}
        onConfirm={signOut}
        title={t('Sign out?')}
        message={t('Your bag and orders will be here when you sign back in.')}
        confirmText={t('Sign out')}
      />
    </section>
  );
}
