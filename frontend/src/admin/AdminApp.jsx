import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import './admin.css';
import AdminLayout from './AdminLayout.jsx';
import AdminLogin from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import ProductForm from './pages/ProductForm.jsx';
import Orders from './pages/Orders.jsx';
import Messages from './pages/Messages.jsx';
import Newsletter from './pages/Newsletter.jsx';
import NewsletterWrite from './pages/NewsletterWrite.jsx';
import Coupons from './pages/Coupons.jsx';
import CouponForm from './pages/CouponForm.jsx';
import Settings from './pages/Settings.jsx';
import { useIsAdmin } from './auth.js';
import { useSettings } from '../lib/settings.js';
import { LanguageProvider } from '../i18n/index.jsx';

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

export default function AdminApp() {
  useNoIndex();
  const isAdmin = useIsAdmin();
  const { adminTheme } = useSettings();

  return (
    <LanguageProvider forced="en">
    <div className="admin" data-theme={adminTheme}>
      {isAdmin ? (
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="products/new" element={<ProductForm />} />
            <Route path="products/:id" element={<ProductForm />} />
            <Route path="orders" element={<Orders />} />
            <Route path="messages" element={<Messages />} />
            <Route path="coupons" element={<Coupons />} />
            <Route path="coupons/new" element={<CouponForm />} />
            <Route path="coupons/:id" element={<CouponForm />} />
            <Route path="newsletter" element={<Newsletter />} />
            <Route path="newsletter/write" element={<NewsletterWrite />} />
            <Route path="newsletter/write/:id" element={<NewsletterWrite />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      ) : (
        <AdminLogin />
      )}
    </div>
    </LanguageProvider>
  );
}
