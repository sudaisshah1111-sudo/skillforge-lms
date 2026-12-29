const MAP = {
  draft: ['badge-intermediate', 'Draft'],
  published: ['badge-beginner', 'Published'],
  archived: ['badge-role', 'Archived'],
};

export default function StatusBadge({ status }) {
  const [cls, label] = MAP[status] || ['badge-role', status];
  return (
    <span className={`badge ${cls}`} style={{ marginTop: 0 }}>
      {label}
    </span>
  );
}