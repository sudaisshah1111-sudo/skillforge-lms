const crypto = require('crypto');


const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ID_FORMAT = /^SF(-[A-HJ-NP-Z2-9]{4}){4}$/;


exports.generateCertificateId = () => {
  const chars = Array.from({ length: 16 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]);
  const groups = [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join(''));
  return `SF-${groups.join('-')}`;
};

exports.isValidCertificateIdFormat = (id) => ID_FORMAT.test(String(id || ''));


exports.normalizeCertificateId = (raw) => String(raw || '').trim().toUpperCase();


exports.checkEligibility = ({ totalLessons = 0, completedLessons = 0, quizzes = [], assignments = [] }) => {
  const lessonsDone = totalLessons > 0 && completedLessons >= totalLessons;

  const quizzesPassed = quizzes.filter((q) => q.passed === true).length;
  const quizzesDone = quizzesPassed === quizzes.length;

  const assignmentsPassed = assignments.filter(
    (a) => typeof a.marks === 'number' && a.marks >= a.passingMarks
  ).length;
  const assignmentsDone = assignmentsPassed === assignments.length;

  const reasons = [];
  if (!lessonsDone) {
    reasons.push(
      totalLessons === 0
        ? 'This course has no lessons yet.'
        : `Complete all lessons (${completedLessons}/${totalLessons} done).`
    );
  }
  if (!quizzesDone) reasons.push(`Pass all quizzes (${quizzesPassed}/${quizzes.length} passed).`);
  if (!assignmentsDone) {
    reasons.push(`Get a passing mark on all assignments (${assignmentsPassed}/${assignments.length} passed).`);
  }

  return {
    eligible: lessonsDone && quizzesDone && assignmentsDone,
    reasons,
    details: {
      lessons: { completed: completedLessons, total: totalLessons, done: lessonsDone },
      quizzes: { passed: quizzesPassed, total: quizzes.length, done: quizzesDone },
      assignments: { passed: assignmentsPassed, total: assignments.length, done: assignmentsDone },
    },
  };
};