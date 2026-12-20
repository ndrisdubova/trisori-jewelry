import { useState } from 'react';
import { LogOut, Moon, RotateCcw, Sun } from 'lucide-react';
import { updateSettings, useSettings } from '../../lib/settings.js';
import { isCustomCatalog, restoreCatalog } from '../../lib/catalog.js';
import { useToast } from '../../context/ToastContext.jsx';
import { adminSignOut, verifyMaintenancePassword } from '../auth.js';
import { Dialog, PageHead, Toggle } from '../ui.jsx';
import CopyToDatabase from '../CopyToDatabase.jsx';

export default function Settings() {
  const { adminTheme, maintenance } = useSettings();
  const { showToast } = useToast();
  const [dialog, setDialog] = useState(null); // 'maintenance' | 'restore'

  return (
    <>
      <PageHead title="Settings" />

      <section className="a-card a-setting">
        <div>
          <h2 className="a-card__title">Appearance</h2>
          <p className="a-muted a-small">How the admin looks. The website itself doesn’t change.</p>
        </div>
        <div className="a-segment" role="radiogroup" aria-label="Admin theme">
          {[
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={adminTheme === id}
              className={`a-segment__opt ${adminTheme === id ? 'is-active' : ''}`}
              onClick={() => updateSettings({ adminTheme: id })}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
      </section>

      <section className="a-card a-setting">
        <div>
          <h2 className="a-card__title">Maintenance mode</h2>
          <p className="a-muted a-small">
            {maintenance
              ? 'On: visitors see a “We’ll be back soon” page. You can still use the admin.'
              : 'Off: the website is open to everyone.'}{' '}
            Turning it on or off needs the maintenance password.
          </p>
        </div>
        <div className="a-setting__control">
          <span className={`a-pill ${maintenance ? 'is-warn' : 'is-on'}`}>{maintenance ? 'On' : 'Off'}</span>
          <Toggle checked={maintenance} onChange={() => setDialog('maintenance')} label="Maintenance mode" />
        </div>
      </section>

      <section className="a-card a-setting">
        <div>
          <h2 className="a-card__title">Products</h2>
          <p className="a-muted a-small">
            {isCustomCatalog()
              ? 'The store uses your edited product list.'
              : 'The store uses the original product list.'}
          </p>
        </div>
        <button type="button" className="a-btn" onClick={() => setDialog('restore')} disabled={!isCustomCatalog()}>
          <RotateCcw size={16} /> Restore original products
        </button>
      </section>

      <CopyToDatabase />

      <section className="a-card a-setting">
        <div>
          <h2 className="a-card__title">Account</h2>
          <p className="a-muted a-small">You’re signed out after 30 minutes without activity, and 5 hours after signing in. 4 wrong passwords lock the sign-in for 5 minutes.</p>
        </div>
        <button type="button" className="a-btn" onClick={adminSignOut}>
          <LogOut size={16} /> Sign out
        </button>
      </section>

      {dialog === 'maintenance' ? (
        <Dialog
          title={maintenance ? 'Turn off maintenance mode?' : 'Turn on maintenance mode?'}
          text={maintenance ? 'The website opens to everyone again.' : 'Visitors will see a “We’ll be back soon” page until you turn it off.'}
          confirmLabel={maintenance ? 'Turn off' : 'Turn on'}
          input={{ label: 'Maintenance password', type: 'password' }}
          onConfirm={async (password) => {
            try {
              await verifyMaintenancePassword(password); // locks after too many wrong passwords
            } catch (err) {
              throw new Error(err.message.replace(/\{(\w+)\}/g, (m, k) => err.vars?.[k] ?? m), { cause: err });
            }
            await updateSettings({ maintenance: !maintenance }); // an error stays in the dialog
            showToast(maintenance ? 'Maintenance mode is off' : 'Maintenance mode is on');
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog === 'restore' ? (
        <Dialog
          title="Restore the original products?"
          text="Every product you added, edited or deleted goes back to how it was. Orders aren’t affected."
          confirmLabel="Restore"
          danger
          onConfirm={async () => {
            await restoreCatalog();
            showToast('Original products restored');
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
