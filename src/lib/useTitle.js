import { useEffect } from 'react';
import { useI18n } from '../i18n/index.jsx';

// Sets the browser tab title, in the visitor's language. `vars` fills placeholders like {id}.
export default function useTitle(title, vars) {
  const { t } = useI18n();
  const text = title ? `${t(title, vars)} · Trisori Jewelry` : `Trisori Jewelry · ${t('Fine jewelry, beautifully simple')}`;
  useEffect(() => {
    document.title = text;
  }, [text]);
}
