import { Minus, Plus } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';

export default function QuantityStepper({ value, onChange, min = 1, max = 10, small, label = 'Quantity' }) {
  const { t } = useI18n();
  return (
    <div className={`stepper ${small ? 'stepper--small' : ''}`} role="group" aria-label={t(label)}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={t('Decrease quantity')}
      >
        <Minus size={small ? 14 : 16} />
      </button>
      <span className="stepper__value" aria-live="polite" key={value}>
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={t('Increase quantity')}
      >
        <Plus size={small ? 14 : 16} />
      </button>
    </div>
  );
}
