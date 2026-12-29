import { Link } from 'react-router-dom';

export default function EmptyState({ icon: Icon, title, message, actionTo, actionLabel }) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">
        <Icon size={34} strokeWidth={1.5} />
      </div>
      <h2 className="h3">{title}</h2>
      {message ? <p className="muted">{message}</p> : null}
      {actionTo ? (
        <Link to={actionTo} className="btn btn--dark">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
