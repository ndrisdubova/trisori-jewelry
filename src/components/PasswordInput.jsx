import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const { t } = useI18n();
  return (
    <span className="password">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password__toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t('Hide password') : t('Show password')}
      >
        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </span>
  );
}
