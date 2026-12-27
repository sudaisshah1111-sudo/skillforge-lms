export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

export const capitalize = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);

export const initialOf = (name = '') => (name.trim().charAt(0) || '?').toUpperCase();

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;