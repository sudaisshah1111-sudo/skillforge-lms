const pad = (n) => String(n).padStart(2, '0');


export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};


export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);