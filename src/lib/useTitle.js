import { useEffect } from 'react';
import { useI18n } from '../i18n/index.jsx';

export default function useTitle(title, vars) {
  const { t } = useI18n();
  const text = title ? `${t(title, vars)} · Trisori Jewelry` : `Trisori Jewelry · ${t('Fine jewelry, beautifully simple')}`;
  useEffect(() => {
    document.title = text;
  }, [text]);
}
