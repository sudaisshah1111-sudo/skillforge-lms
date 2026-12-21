
exports.calculateProgress = (completed, total) => {
  if (!total || total <= 0) return 0;
  const percent = Math.round((completed / total) * 100);
  return Math.min(100, Math.max(0, percent));
};


exports.isLessonUnlocked = (orderedIds, completedIds, lessonId, sequential) => {
  if (!sequential) return true;
  const index = orderedIds.indexOf(lessonId);
  if (index === -1) return false;
  // Every lesson before this one must be completed
  return orderedIds.slice(0, index).every((id) => completedIds.has(id));
};