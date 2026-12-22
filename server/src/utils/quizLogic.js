const crypto = require('crypto');


exports.shuffle = (items) => {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// Checks the questions an instructor sends. Returns an error message, or null if all is valid.
exports.validateQuestions = (questions) => {
  if (!Array.isArray(questions) || questions.length === 0) {
    return 'A quiz needs at least one question.';
  }
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const n = i + 1;
    if (!q || !q.text || !String(q.text).trim()) return `Question ${n} needs text.`;
    if (!['single', 'multiple', 'truefalse'].includes(q.type)) {
      return `Question ${n}: type must be single, multiple or truefalse.`;
    }
    if (!Array.isArray(q.options)) return `Question ${n} needs options.`;
    if (q.options.some((o) => !o || !o.text || !String(o.text).trim())) {
      return `Question ${n}: every option needs text.`;
    }
    const correct = q.options.filter((o) => o.isCorrect === true).length;

    if (q.type === 'truefalse') {
      if (q.options.length !== 2 || correct !== 1) {
        return `Question ${n}: true/false needs exactly 2 options and 1 correct answer.`;
      }
    } else if (q.type === 'single') {
      if (q.options.length < 2 || q.options.length > 6 || correct !== 1) {
        return `Question ${n}: single choice needs 2-6 options and exactly 1 correct answer.`;
      }
    } else if (q.options.length < 2 || q.options.length > 6 || correct < 1) {
      return `Question ${n}: multiple choice needs 2-6 options and at least 1 correct answer.`;
    }
  }
  return null;
};


exports.gradeQuiz = (questions, answers, passingScore) => {
  let pointsEarned = 0;
  let totalPoints = 0;
  const results = {};

  for (const q of questions) {
    const points = q.points || 1;
    totalPoints += points;

    const correctIds = q.options
      .filter((o) => o.isCorrect)
      .map((o) => o._id.toString())
      .sort();

    const selected = [...new Set((answers[q._id.toString()] || []).map(String))].sort();

    const isRight =
      correctIds.length > 0 &&
      correctIds.length === selected.length &&
      correctIds.every((id, index) => id === selected[index]);

    results[q._id.toString()] = isRight;
    if (isRight) pointsEarned += points;
  }

  const score = totalPoints ? Math.round((pointsEarned / totalPoints) * 100) : 0;
  return { pointsEarned, totalPoints, score, passed: score >= passingScore, results };
};