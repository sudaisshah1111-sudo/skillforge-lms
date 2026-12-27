import { Check, Info } from 'lucide-react';

export const Spinner = ({ size = 20 }) => (
  <span className="spinner" style={{ width: size, height: size }} role="status" aria-label="Loading" />
);

export const PageLoader = () => (
  <div className="page-loader">
    <Spinner size={36} />
  </div>
);

export const Alert = ({ type = 'error', children }) => (
  <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
    {type === 'success' ? <Check size={18} /> : <Info size={18} />}
    <div>{children}</div>
  </div>
);

export const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className="empty">
    {Icon && (
      <span className="empty-icon">
        <Icon size={28} />
      </span>
    )}
    <h3>{title}</h3>
    {text && <p className="muted">{text}</p>}
    {action}
  </div>
);