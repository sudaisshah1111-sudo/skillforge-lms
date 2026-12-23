exports.backoffMs = (attempt) => {
  const n = Math.max(1, Math.floor(attempt) || 1);
  return Math.min(30 * 1000 * 2 ** (n - 1), 60 * 60 * 1000);
};


exports.shouldRetry = (attempts, maxAttempts) => attempts < maxAttempts;