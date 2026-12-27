export default function ProgressBar({ value = 0, size = 'md' }) {
  const v = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className={`progress progress-${size}`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-fill" style={{ width: `${v}%` }} />
    </div>
  );
}