import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Newspaper,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings as SettingsIcon,
  ShoppingBag,
  TicketPercent,
  X,
} from 'lucide-react';
import { adminSignOut } from './auth.js';
import Logo from '../components/Logo.jsx';
import { updateSettings, useSettings } from '../lib/settings.js';
import { useDbVersion } from '../lib/db.js';
import { getMessages } from '../lib/messages.js';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
  { to: '/admin/messages', label: 'Messages', icon: Mail, badge: 'unread' },
  { to: '/admin/newsletter', label: 'Newsletter', icon: Newspaper },
  { to: '/admin/settings', label: 'Settings', icon: SettingsIcon },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { maintenance, adminTheme, adminSidebarCollapsed: collapsed } = useSettings();
  const logoTone = adminTheme === 'dark' ? 'light' : 'dark';
  useDbVersion();
  const unread = getMessages().filter((m) => !m.read).length;

  // Close the phone menu after moving to another page.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    const title = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)))?.label;
    document.title = `${title ?? 'Admin'} · Trisori Admin`;
  }, [pathname]);

  return (
    <div className={`a-shell ${open ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className="a-side" aria-label="Admin">
        <div className="a-side__brand">
          <Logo tone={logoTone} className="a-logo" />
          <span className="a-side__tag">Admin</span>
        </div>
        <nav className="a-nav">
          {NAV.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `a-nav__link ${isActive ? 'is-active' : ''}`}
              title={collapsed ? label : undefined}
            >
              <Icon size={17} strokeWidth={1.8} />
              <span className="a-nav__label">{label}</span>
              {badge === 'unread' && unread ? <span className="a-count">{unread}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="a-side__foot">
          <a href="/" target="_blank" rel="noreferrer" className="a-nav__link" title={collapsed ? 'View website' : undefined}>
            <ExternalLink size={17} strokeWidth={1.8} />
            <span className="a-nav__label">View website</span>
          </a>
          <button type="button" className="a-nav__link" onClick={adminSignOut} title={collapsed ? 'Sign out' : undefined}>
            <LogOut size={17} strokeWidth={1.8} />
            <span className="a-nav__label">Sign out</span>
          </button>
          {/* Large screens only: on phones the sidebar is a slide-out menu. */}
          <button
            type="button"
            className="a-nav__link a-side__collapse"
            onClick={() => updateSettings({ adminSidebarCollapsed: !collapsed })}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : undefined}
          >
            {collapsed ? <PanelLeftOpen size={17} strokeWidth={1.8} /> : <PanelLeftClose size={17} strokeWidth={1.8} />}
            <span className="a-nav__label">{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
          </button>
        </div>
      </aside>
      <button type="button" className="a-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />

      <div className="a-main">
        <header className="a-top">
          <button type="button" className="a-icon-btn a-top__menu" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Logo tone={logoTone} className="a-logo a-top__brand" />
        </header>
        {maintenance ? (
          <div className="a-banner">
            Maintenance mode is on. Visitors see the “back soon” page.{' '}
            <NavLink to="/admin/settings">Settings</NavLink>
          </div>
        ) : null}
        <main className="a-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
