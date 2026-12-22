const { shuffle, validateQuestions, gradeQuiz } = require('../src/utils/quizLogic');


const questions = [
  { _id: 'q1', points: 1, options: [{ _id: 'a', isCorrect: false }, { _id: 'b', isCorrect: true }, { _id: 'c', isCorrect: false }] },
  { _id: 'q2', points: 2, options: [{ _id: 'd', isCorrect: true }, { _id: 'e', isCorrect: false }, { _id: 'f', isCorrect: true }] },
  { _id: 'q3', points: 1, options: [{ _id: 'g', isCorrect: true }, { _id: 'h', isCorrect: false }] },
];

describe('gradeQuiz', () => {
  test('all correct answers give 100% and pass', () => {
    const r = gradeQuiz(questions, { q1: ['b'], q2: ['d', 'f'], q3: ['g'] }, 60);
    expect(r.score).toBe(100);
    expect(r.passed).toBe(true);
    expect(r.pointsEarned).toBe(4);
  });

  test('all wrong answers give 0% and fail', () => {
    const r = gradeQuiz(questions, { q1: ['a'], q2: ['e'], q3: ['h'] }, 60);
    expect(r.score).toBe(0);
    expect(r.passed).toBe(false);
  });

  test('no answers give 0%', () => {
    expect(gradeQuiz(questions, {}, 60).score).toBe(0);
  });

  test('multiple choice needs ALL correct options (partial answer is wrong)', () => {
    const r = gradeQuiz(questions, { q1: ['b'], q2: ['d'], q3: ['g'] }, 60);
    expect(r.results.q2).toBe(false);
    expect(r.score).toBe(50);
  });

  test('selecting an extra wrong option makes a multiple choice question wrong', () => {
    const r = gradeQuiz(questions, { q2: ['d', 'e', 'f'] }, 60);
    expect(r.results.q2).toBe(false);
  });

  test('points are weighted (only q2 correct = 2 of 4 points)', () => {
    const r = gradeQuiz(questions, { q2: ['d', 'f'] }, 60);
    expect(r.pointsEarned).toBe(2);
    expect(r.score).toBe(50);
  });

  test('passing score is respected (50% passes at 50, fails at 60)', () => {
    const answers = { q1: ['b'], q3: ['g'] };
    expect(gradeQuiz(questions, answers, 50).passed).toBe(true);
    expect(gradeQuiz(questions, answers, 60).passed).toBe(false);
  });

  test('sending the same option twice does not change the result', () => {
    const r = gradeQuiz(questions, { q1: ['b', 'b'] }, 60);
    expect(r.results.q1).toBe(true);
  });

  test('an answer order does not matter', () => {
    const r = gradeQuiz(questions, { q2: ['f', 'd'] }, 60);
    expect(r.results.q2).toBe(true);
  });
});

describe('validateQuestions', () => {
  const good = [
    { text: 'Q?', type: 'single', options: [{ text: 'x', isCorrect: true }, { text: 'y' }] },
  ];

  test('accepts a valid question', () => {
    expect(validateQuestions(good)).toBeNull();
  });
  test('rejects an empty list', () => {
    expect(validateQuestions([])).toMatch(/at least one/);
  });
  test('rejects single choice with two correct options', () => {
    const bad = [{ text: 'Q?', type: 'single', options: [{ text: 'x', isCorrect: true }, { text: 'y', isCorrect: true }] }];
    expect(validateQuestions(bad)).not.toBeNull();
  });
  test('rejects true/false with three options', () => {
    const bad = [{ text: 'Q?', type: 'truefalse', options: [{ text: 'a', isCorrect: true }, { text: 'b' }, { text: 'c' }] }];
    expect(validateQuestions(bad)).not.toBeNull();
  });
  test('rejects multiple choice with no correct option', () => {
    const bad = [{ text: 'Q?', type: 'multiple', options: [{ text: 'a' }, { text: 'b' }] }];
    expect(validateQuestions(bad)).not.toBeNull();
  });
});

describe('shuffle', () => {
  test('keeps the same items and does not change the original array', () => {
    const original = [1, 2, 3, 4, 5, 6];
    const result = shuffle(original);
    expect([...result].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(original).toEqual([1, 2, 3, 4, 5, 6]);
  });
  test('produces different orders over many runs', () => {
    const orders = new Set();
    for (let i = 0; i < 30; i++) orders.add(shuffle([1, 2, 3, 4, 5]).join(','));
    expect(orders.size).toBeGreaterThan(1);
  });
});