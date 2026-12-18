import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import { ChevronLeft, ChevronRight, ShoppingBag, User } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { CATEGORIES, IMAGES } from '../data/products.js';
import { useProducts } from '../lib/catalog.js';
import { useI18n } from '../i18n/index.jsx';
import LanguageSwitch from './LanguageSwitch.jsx';
import { useIsAdmin } from '../admin/auth.js';

/* ----------------------------------------------------------------
   Menu content, shared by the desktop flyout and the mobile menu
   ---------------------------------------------------------------- */

const pieceLink = (p) => ({ label: p.name, to: `/piece/${p.id}` });

// Built from the live catalogue, so pieces the admin adds appear in the menus.
function buildMenus(PRODUCTS, t) {
  return {
  collections: {
    label: t('Collections'),
    to: '/collections',
    title: t('Shop Collections'),
    primary: [
      { label: t('All Pieces'), to: '/collections' },
      ...CATEGORIES.map((c) => ({ label: t(c.name), to: `/collections/${c.id}` })),
    ],
    secondaryTitle: t('Bestsellers'),
    secondary: PRODUCTS.filter((p) => p.tag === 'Bestseller').map(pieceLink),
    tertiaryTitle: t('New Arrivals'),
    tertiary: PRODUCTS.filter((p) => p.tag === 'New').map(pieceLink),
    image: IMAGES.collectionsCard,
    caption: t('Fine jewelry, beautifully simple.'),
    captionTo: '/collections',
  },
  ...Object.fromEntries(
    CATEGORIES.map((c) => [
      c.id,
      {
        label: t(c.name),
        to: `/collections/${c.id}`,
        title: t('Explore {name}', { name: t(c.name) }),
        primary: [
          { label: t('All {name}', { name: t(c.name) }), to: `/collections/${c.id}` },
          ...PRODUCTS.filter((p) => p.category === c.id).map(pieceLink),
        ],
        secondaryTitle: t('More Collections'),
        secondary: CATEGORIES.filter((o) => o.id !== c.id).map((o) => ({
          label: t(o.name),
          to: `/collections/${o.id}`,
        })),
        tertiaryTitle: 'Trisori',
        tertiary: [
          { label: t('Contact us'), to: '/contact' },
          { label: t('Our story'), to: '/about' },
        ],
        image: c.image,
        caption: t(c.blurb),
        captionTo: `/collections/${c.id}`,
      },
    ])
  ),
};
}

const MENU_KEYS = ['collections', ...CATEGORIES.map((c) => c.id)];
const PLAIN_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]; // labels are translated where they're shown

/* ----------------------------------------------------------------
   Desktop flyout panel (Apple-style)
   ---------------------------------------------------------------- */

function FlyoutContent({ menu }) {
  const { t } = useI18n();
  // Stagger order: heading, primary links, heading, secondary, heading, tertiary, card.
  const p = 1;
  const s = p + menu.primary.length + 1;
  const tq = s + menu.secondary.length + 1; // tertiary column start
  const card = tq + menu.tertiary.length;
  const at = (n) => ({ '--i': n });
  return (
    <div className="flyout__content container">
      <div className="flyout__col flyout__col--primary">
        <p className="flyout__heading flyout__item" style={at(0)}>
          {menu.title}
        </p>
        <ul>
          {menu.primary.map((l, n) => (
            <li key={l.to + l.label} className="flyout__item" style={at(p + n)}>
              <Link to={l.to} className="flyout__big">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="flyout__col">
        <p className="flyout__heading flyout__item" style={at(s - 1)}>
          {menu.secondaryTitle}
        </p>
        <ul>
          {menu.secondary.map((l, n) => (
            <li key={l.to} className="flyout__item" style={at(s + n)}>
              <Link to={l.to} className="flyout__small">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="flyout__heading flyout__heading--spaced flyout__item" style={at(tq - 1)}>
          {menu.tertiaryTitle}
        </p>
        <ul>
          {menu.tertiary.map((l, n) => (
            <li key={l.to} className="flyout__item" style={at(tq + n)}>
              <Link to={l.to} className="flyout__small">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Link to={menu.captionTo} className="flyout__card flyout__item" style={at(card)}>
        <img src={menu.image.replace(/w=\d+/, 'w=700')} alt="" />
        <span className="flyout__card-text">
          {menu.caption}
          <span className="flyout__card-cta">
            {t('Shop now')} <ChevronRight size={15} />
          </span>
        </span>
      </Link>
    </div>
  );
}

/* ----------------------------------------------------------------
   Header
   ---------------------------------------------------------------- */

function BagLink({ count, onMouseEnter }) {
  const { t } = useI18n();
  return (
    <Link
      to="/bag"
      className="icon-link bag-link"
      aria-label={count === 1 ? t('Bag, 1 item') : t('Bag, {count} items', { count })}
      data-bag-target
      onMouseEnter={onMouseEnter}
    >
      <ShoppingBag size={20} strokeWidth={1.7} />
      {count > 0 ? (
        <span className="bag-link__count" key={count}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}

export default function Header() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { cartCount } = useStore();
  const products = useProducts();
  const isAdmin = useIsAdmin(); // the admin has the same profile picture, with a small gold mark
  const { t } = useI18n();
  const MENUS = useMemo(() => buildMenus(products, t), [products, t]);
  const [scrolled, setScrolled] = useState(false);

  // Desktop flyout
  const [active, setActive] = useState(null); // open menu key, or null
  const [shown, setShown] = useState(null); // content kept visible while the panel closes
  const [panelHeight, setPanelHeight] = useState(0);
  const contentRef = useRef(null);
  const closeTimer = useRef(null);

  // Mobile menu
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState(null); // mobile sub-menu key

  // Close everything when the page changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setSub(null);
    setActive(null);
  }

  const openMenu = (key) => {
    clearTimeout(closeTimer.current);
    setActive(key);
    setShown(key);
  };
  const scheduleClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setActive(null), 160);
  };
  const cancelClose = () => clearTimeout(closeTimer.current);

  // Measure the content so the panel animates to its exact height,
  // including when moving between two menus of different sizes.
  useLayoutEffect(() => {
    const height = active && contentRef.current ? contentRef.current.offsetHeight : 0;
    setPanelHeight(height);
  }, [active, shown]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // The header tucks away while scrolling down a page and glides back when scrolling up.
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 8);
      if (Math.abs(y - lastY) > 6) {
        setTucked(y > lastY && y > 160);
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('menu-open', open);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setActive(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const flyoutOpen = active !== null;
  const shownMenu = shown ? MENUS[shown] : null;

  const toggleMobile = () => {
    setOpen((o) => !o);
    setSub(null);
  };

  return (
    <>
      <header
        className={`header ${scrolled || open ? 'header--solid' : ''} ${flyoutOpen ? 'header--flyout' : ''} ${
          tucked && !open && !flyoutOpen ? 'is-tucked' : ''
        }`}
        onMouseLeave={scheduleClose}
        onMouseEnter={cancelClose}
      >
        <div className="header__inner container">
          <Link
            to="/"
            className="wordmark"
            aria-label={t('Trisori Jewelry, home')}
            onMouseEnter={scheduleClose}
          >
            <Logo decorative />
          </Link>

          <nav className="nav" aria-label={t('Main')}>
            {MENU_KEYS.map((key) => (
              <NavLink
                key={key}
                to={MENUS[key].to}
                end={key === 'collections'}
                className={({ isActive }) =>
                  `nav__link ${isActive ? 'is-active' : ''} ${active === key ? 'is-hover' : ''}`
                }
                onMouseEnter={() => openMenu(key)}
                onFocus={() => openMenu(key)}
                aria-expanded={active === key}
              >
                {MENUS[key].label}
              </NavLink>
            ))}
            {PLAIN_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) => `nav__link ${isActive ? 'is-active' : ''}`}
                onMouseEnter={scheduleClose}
                onFocus={() => setActive(null)}
              >
                {t(l.label)}
              </NavLink>
            ))}
          </nav>

          <div className="header__icons">
            <LanguageSwitch className="lang-switch--header" />
            <Link
              to={user ? '/account' : '/login'}
              className={`icon-link account-link ${isAdmin ? 'is-admin' : ''}`}
              aria-label={user ? (isAdmin ? t('Administrator account') : t('Your account')) : t('Sign in')}
              title={isAdmin ? t('Administrator account') : undefined}
              onMouseEnter={scheduleClose}
            >
              {user ? <Avatar name={user.name} photo={user.photo} size={26} /> : <User size={20} strokeWidth={1.7} />}
            </Link>
            <BagLink count={cartCount} onMouseEnter={scheduleClose} />
          </div>

          <button
            type="button"
            className="menu-toggle"
            aria-label={open ? t('Close menu') : t('Open menu')}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={toggleMobile}
          >
            <span className={`burger ${open ? 'is-open' : ''}`} aria-hidden="true">
              <span />
              <span />
            </span>
          </button>
        </div>

        {/* Desktop flyout */}
        <div
          className={`flyout ${flyoutOpen ? 'is-open' : ''}`}
          style={{ height: panelHeight }}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === 'height' && !flyoutOpen) {
              setShown(null);
            }
          }}
          aria-hidden={!flyoutOpen}
          inert={!flyoutOpen}
        >
          <div ref={contentRef} key={shown ?? 'none'}>
            {shownMenu ? <FlyoutContent menu={shownMenu} /> : null}
          </div>
        </div>

        {/* Mobile menu with Apple-style sub-menus */}
        <div
          id="mobile-menu"
          className={`mobile-menu ${open ? 'is-open' : ''} ${sub ? 'is-sub' : ''}`}
          aria-hidden={!open}
          inert={!open}
        >
          <div className="mobile-menu__track">
            <nav
              className="container mobile-menu__view mobile-menu__view--main"
              aria-label={t('Menu')}
              inert={!!sub}
            >
              <NavLink to="/" end className="mobile-menu__link" style={{ '--i': 0 }}>
                {t('Home')}
              </NavLink>
              {MENU_KEYS.map((key, i) => (
                <button
                  key={key}
                  type="button"
                  className={`mobile-menu__link mobile-menu__link--more ${
                    key !== 'collections' ? 'mobile-menu__link--sub' : ''
                  }`}
                  style={{ '--i': i + 1 }}
                  onClick={() => setSub(key)}
                >
                  {MENUS[key].label}
                  <ChevronRight size={key === 'collections' ? 24 : 20} />
                </button>
              ))}
              {PLAIN_LINKS.map((l, i) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className="mobile-menu__link"
                  style={{ '--i': MENU_KEYS.length + i + 1 }}
                >
                  {t(l.label)}
                </NavLink>
              ))}
              <div className="mobile-menu__account" style={{ '--i': MENU_KEYS.length + PLAIN_LINKS.length + 1 }}>
                <NavLink to="/bag" className="mobile-menu__pill">
                  <ShoppingBag size={18} /> {t('Bag')}{cartCount ? ` (${cartCount})` : ''}
                </NavLink>
                {user ? (
                  <>
                    {isAdmin ? null : (
                      <NavLink to="/orders" className="mobile-menu__pill">
                        {t('Orders')}
                      </NavLink>
                    )}
                    <NavLink to="/account" className={`mobile-menu__pill ${isAdmin ? 'is-admin' : ''}`}>
                      <Avatar name={user.name} photo={user.photo} size={22} /> {t('Account')}
                    </NavLink>
                  </>
                ) : (
                  <NavLink to="/login" className="mobile-menu__pill mobile-menu__pill--dark">
                    <User size={18} /> {t('Sign in')}
                  </NavLink>
                )}
                <LanguageSwitch className="lang-switch--menu" />
              </div>
            </nav>

            <div className="container mobile-menu__view mobile-menu__view--sub" inert={!sub}>
              {sub ? (
                <div key={sub}>
                  <button type="button" className="mobile-menu__back" onClick={() => setSub(null)}>
                    <ChevronLeft size={20} /> {t('Back')}
                  </button>
                  <p className="mobile-menu__heading">{MENUS[sub].title}</p>
                  {MENUS[sub].primary.map((l, i) => (
                    <Link
                      key={l.to + l.label}
                      to={l.to}
                      className="mobile-menu__sublink"
                      style={{ '--i': i }}
                    >
                      {l.label}
                    </Link>
                  ))}
                  <p className="mobile-menu__heading mobile-menu__heading--spaced">
                    {MENUS[sub].secondaryTitle}
                  </p>
                  {MENUS[sub].secondary.map((l, i) => (
                    <Link
                      key={l.to}
                      to={l.to}
                      className="mobile-menu__smalllink"
                      style={{ '--i': MENUS[sub].primary.length + i }}
                    >
                      {l.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Blurs the page behind the open flyout */}
      <div
        className={`flyout-backdrop ${flyoutOpen ? 'is-open' : ''}`}
        aria-hidden="true"
        onMouseEnter={scheduleClose}
      />
    </>
  );
}
