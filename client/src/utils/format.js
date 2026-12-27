export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '';

export const capitalize = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);

export const initialOf = (name = '') => (name.trim().charAt(0) || '?').toUpperCase();

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const formatBytes = (bytes = 0) =>
  bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;


export const formatMinutes = (minutes = 0) =>
  minutes < 1 ? `${Math.round(minutes * 60)} seconds` : `${Number.isInteger(minutes) ? minutes : minutes.toFixed(1)} min`;

export const timeAgo = (value) => {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds >= 30 * 86400) return formatDate(value);
  for (const [name, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
};