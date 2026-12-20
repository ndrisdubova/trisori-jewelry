import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { rememberPromo } from '../lib/coupons.js';
import { useToast } from '../context/ToastContext.jsx';
import { useI18n } from '../i18n/index.jsx';

// A link with ?promo=CODE (the "Shop now" button in a discount email): the code is remembered
// and applied at checkout, and taken out of the address so it isn't shared by accident.
export default function PromoFromLink() {
  const [params, setParams] = useSearchParams();
  const code = params.get('promo')?.trim();
  const { showToast } = useToast();
  const { t } = useI18n();

  useEffect(() => {
    if (!code) return;
    if (/^[A-Za-z0-9-]{3,40}$/.test(code)) {
      rememberPromo(code);
      showToast(t('Your code {code} will be added at checkout.', { code: code.toUpperCase() }));
    }
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.delete('promo');
        return next;
      },
      { replace: true }
    );
  }, [code, setParams, showToast, t]);

  return null;
}
