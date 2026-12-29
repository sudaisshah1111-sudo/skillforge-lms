let counter = 0;

export const newKey = () => `k${++counter}`;

const blankOptions = (type) =>
  type === 'truefalse'
    ? [
        { key: newKey(), text: 'True', isCorrect: true },
        { key: newKey(), text: 'False', isCorrect: false },
      ]
    : [0, 1, 2, 3].map((i) => ({ key: newKey(), text: '', isCorrect: i === 0 }));

export const makeQuestion = (type = 'single') => ({
  key: newKey(),
  text: '',
  type,
  points: 1,
  options: blankOptions(type),
});


export const changeType = (question, type) => {
  if (type === question.type) return question;
  if (type === 'truefalse') return { ...question, type, options: blankOptions('truefalse') };
  if (question.type === 'truefalse') return { ...question, type, options: blankOptions(type) };

  if (type === 'single') {
  
    let found = false;
    const options = question.options.map((o) => {
      if (o.isCorrect && !found) {
        found = true;
        return o;
      }
      return { ...o, isCorrect: false };
    });
    if (!found && options.length) options[0] = { ...options[0], isCorrect: true };
    return { ...question, type, options };
  }
  return { ...question, type };
};


export const validateQuiz = (settings, questions) => {
  const title = settings.title.trim();
  if (title.length < 2) return 'Give the quiz a title.';
  if (title.length > 120) return 'The title is too long (maximum 120 characters).';

  const minutes = Number(settings.timeLimitMinutes);
  if (settings.timeLimitMinutes === '' || !Number.isFinite(minutes) || minutes < 0.1 || minutes > 240) {
    return 'The time limit must be between 0.1 and 240 minutes.';
  }
  const pass = Number(settings.passingScore);
  if (settings.passingScore === '' || !Number.isInteger(pass) || pass < 0 || pass > 100) {
    return 'The passing score must be a whole number from 0 to 100.';
  }
  const attempts = Number(settings.maxAttempts);
  if (settings.maxAttempts === '' || !Number.isInteger(attempts) || attempts < 1 || attempts > 20) {
    return 'Attempts must be a whole number from 1 to 20.';
  }
  if (!questions.length) return 'Add at least one question.';

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const n = i + 1;
    if (!q.text.trim()) return `Question ${n} needs text.`;
    const points = Number(q.points);
    if (!Number.isInteger(points) || points < 1) return `Question ${n}: points must be a whole number of at least 1.`;
    if (q.options.some((o) => !o.text.trim())) return `Question ${n}: every option needs text.`;

    const correct = q.options.filter((o) => o.isCorrect).length;
    if (q.type === 'truefalse') {
      if (q.options.length !== 2 || correct !== 1) return `Question ${n}: choose whether the statement is true or false.`;
    } else if (q.options.length < 2 || q.options.length > 6) {
      return `Question ${n}: use between 2 and 6 options.`;
    } else if (q.type === 'single' && correct !== 1) {
      return `Question ${n}: mark exactly one correct answer.`;
    } else if (q.type === 'multiple' && correct < 1) {
      return `Question ${n}: mark at least one correct answer.`;
    }
  }
  return '';
};


export const toPayload = (settings, questions) => ({
  title: settings.title.trim(),
  timeLimitMinutes: Number(settings.timeLimitMinutes),
  passingScore: Number(settings.passingScore),
  maxAttempts: Number(settings.maxAttempts),
  questions: questions.map((q) => ({
    text: q.text.trim(),
    type: q.type,
    points: Number(q.points),
    options: q.options.map((o) => ({ text: o.text.trim(), isCorrect: !!o.isCorrect })),
  })),
});


export const fromServerQuiz = (quiz) => ({
  settings: {
    title: quiz.title,
    timeLimitMinutes: String(quiz.timeLimitMinutes),
    passingScore: String(quiz.passingScore),
    maxAttempts: String(quiz.maxAttempts),
  },
  questions: quiz.questions.map((q) => ({
    key: newKey(),
    text: q.text,
    type: q.type,
    points: q.points || 1,
    options: q.options.map((o) => ({ key: newKey(), text: o.text, isCorrect: !!o.isCorrect })),
  })),
});