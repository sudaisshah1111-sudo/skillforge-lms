const {
  checkEligibility,
  generateCertificateId,
  isValidCertificateIdFormat,
  normalizeCertificateId,
} = require('../src/utils/certificateLogic');
const { buildCertificatePdf } = require('../src/utils/certificatePdf');

jest.setTimeout(20000);

const everythingDone = {
  totalLessons: 4,
  completedLessons: 4,
  quizzes: [{ passed: true }, { passed: true }],
  assignments: [{ marks: 80, passingMarks: 50 }],
};

describe('checkEligibility', () => {
  test('eligible when lessons, quizzes and assignments are all done', () => {
    const r = checkEligibility(everythingDone);
    expect(r.eligible).toBe(true);
    expect(r.reasons).toEqual([]);
  });

  test('not eligible when one lesson is missing', () => {
    const r = checkEligibility({ ...everythingDone, completedLessons: 3 });
    expect(r.eligible).toBe(false);
    expect(r.details.lessons.done).toBe(false);
    expect(r.reasons).toHaveLength(1);
  });

  test('not eligible when the course has no lessons', () => {
    const r = checkEligibility({ totalLessons: 0, completedLessons: 0, quizzes: [], assignments: [] });
    expect(r.eligible).toBe(false);
  });

  test('not eligible when a quiz is not passed', () => {
    const r = checkEligibility({ ...everythingDone, quizzes: [{ passed: true }, { passed: false }] });
    expect(r.eligible).toBe(false);
    expect(r.details.quizzes).toEqual({ passed: 1, total: 2, done: false });
  });

  test('not eligible when an assignment is not graded yet', () => {
    const r = checkEligibility({ ...everythingDone, assignments: [{ marks: null, passingMarks: 50 }] });
    expect(r.eligible).toBe(false);
    expect(r.details.assignments.done).toBe(false);
  });

  test('not eligible when the assignment mark is below the passing mark', () => {
    const r = checkEligibility({ ...everythingDone, assignments: [{ marks: 49, passingMarks: 50 }] });
    expect(r.eligible).toBe(false);
  });

  test('eligible when the assignment mark equals the passing mark exactly', () => {
    const r = checkEligibility({ ...everythingDone, assignments: [{ marks: 50, passingMarks: 50 }] });
    expect(r.eligible).toBe(true);
  });

  test('a course without quizzes or assignments only needs its lessons', () => {
    const r = checkEligibility({ totalLessons: 2, completedLessons: 2, quizzes: [], assignments: [] });
    expect(r.eligible).toBe(true);
  });

  test('lists every unmet requirement', () => {
    const r = checkEligibility({
      totalLessons: 4,
      completedLessons: 1,
      quizzes: [{ passed: false }],
      assignments: [{ marks: null, passingMarks: 50 }],
    });
    expect(r.eligible).toBe(false);
    expect(r.reasons).toHaveLength(3);
  });
});

describe('certificate IDs', () => {
  test('generated IDs have the expected format', () => {
    const id = generateCertificateId();
    expect(id).toMatch(/^SF(-[A-HJ-NP-Z2-9]{4}){4}$/);
    expect(isValidCertificateIdFormat(id)).toBe(true);
  });

  test('1000 generated IDs are all different (random, not sequential)', () => {
    const ids = new Set();
    for (let i = 0; i < 1000; i++) ids.add(generateCertificateId());
    expect(ids.size).toBe(1000);
  });

  test('invalid formats are rejected', () => {
    expect(isValidCertificateIdFormat('')).toBe(false);
    expect(isValidCertificateIdFormat('12345')).toBe(false);
    expect(isValidCertificateIdFormat('SF-AAAA-BBBB-CCCC')).toBe(false);
    expect(isValidCertificateIdFormat('SF-AAAA-BBBB-CCCC-DDDI')).toBe(false); // letter I is not used
    expect(isValidCertificateIdFormat("SF-AAAA-BBBB-CCCC-DDDD' OR 1=1")).toBe(false);
  });

  test('IDs are normalized (trimmed, upper case)', () => {
    expect(normalizeCertificateId('  sf-abcd-efgh-jklm-npqr ')).toBe('SF-ABCD-EFGH-JKLM-NPQR');
  });
});

describe('buildCertificatePdf', () => {
  const sample = {
    certificateId: 'SF-ABCD-EFGH-JKLM-NPQR',
    studentName: 'Test Student',
    courseTitle: 'Test Course',
    instructorName: 'Test Instructor',
    completedAt: new Date(),
  };

  test('creates a real PDF file', async () => {
    const pdf = await buildCertificatePdf(sample);
    expect(pdf.slice(0, 4).toString()).toBe('%PDF');
    expect(pdf.length).toBeGreaterThan(2000);
  });

  test('handles very long names and titles without failing', async () => {
    const pdf = await buildCertificatePdf({
      ...sample,
      studentName: 'A'.repeat(60),
      courseTitle: 'Very long course title '.repeat(10),
    });
    expect(pdf.slice(0, 4).toString()).toBe('%PDF');
  });
});