import { useI18n } from '../i18n/index.jsx';

export default function StatusBadge({ status }) {
  const { t } = useI18n();
  return (
    <span className={`status status--${status.key}`}>
      <span className="status__dot" />
      {t(status.label)}
    </span>
  );
}
