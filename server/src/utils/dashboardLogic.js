
exports.percentage = (part, total) => {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
};


exports.averageOf = (sum, count) => {
  if (!count || count <= 0) return null;
  return Math.round((sum / count) * 10) / 10;
};