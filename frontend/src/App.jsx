import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Collections from './pages/Collections.jsx';
import Product from './pages/Product.jsx';
import About from './pages/About.jsx';
import Contact from './pages/Contact.jsx';
import NotFound from './pages/NotFound.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Unsubscribe from './pages/Unsubscribe.jsx';
import RingSize from './pages/RingSize.jsx';
import Bag from './pages/Bag.jsx';
import Checkout from './pages/Checkout.jsx';
import OrderComplete from './pages/OrderComplete.jsx';
import Orders from './pages/Orders.jsx';
import OrderTrack from './pages/OrderTrack.jsx';
import Account from './pages/Account.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import BackToTop from './components/BackToTop.jsx';
import AdminPanelButton from './components/AdminPanelButton.jsx';
import PromoFromLink from './components/PromoFromLink.jsx';
import Maintenance from './pages/Maintenance.jsx';
import { useSettings } from './lib/settings.js';
import { useAdminActivity, useIsAdmin } from './admin/auth.js';
import useServerSync from './lib/useServerSync.js';
import { useI18n } from './i18n/index.jsx';

const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  const { maintenance } = useSettings();
  const isAdmin = useIsAdmin();
  useAdminActivity();
  useServerSync();
  const { t } = useI18n();

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense fallback={null}>
        <AdminApp />
      </Suspense>
    );
  }

  if (maintenance && !isAdmin && pathname !== '/unsubscribe') return <Maintenance />;

  const isAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password', '/unsubscribe'].includes(pathname);

  return (
    <>
      {maintenance ? (
        <div className="maintenance-bar" role="status">
          {t('Maintenance mode is on: visitors see the “back soon” page.')}
        </div>
      ) : null}
      <ScrollToTop />
      <PromoFromLink />
      <a className="skip-link" href="#main">
        {t('Skip to content')}
      </a>
      <Header />
      <main id="main" key={pathname} className="page-enter">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/collections/:category" element={<Collections />} />
          <Route path="/piece/:id" element={<Product />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          <Route path="/bag" element={<Bag />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-complete/:id" element={<OrderComplete />} />
          <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
          <Route path="/orders/:id" element={<OrderTrack />} />
          <Route path="/ring-size" element={<RingSize />} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {isAuthPage ? null : <Footer />}
      <BackToTop />
      <AdminPanelButton />
    </>
  );
}
