import { Link } from 'react-router-dom';
import { LayoutDashboard } from 'lucide-react';
import { useIsAdmin } from '../admin/auth.js';
import { useI18n } from '../i18n/index.jsx';

export default function AdminPanelButton() {
  const { t } = useI18n();
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;
  return (
    <Link to="/admin" className="panel-btn" title={t('Back to the admin panel')}>
      <LayoutDashboard size={17} strokeWidth={1.9} />
      {t('Panel')}
    </Link>
  );
}
