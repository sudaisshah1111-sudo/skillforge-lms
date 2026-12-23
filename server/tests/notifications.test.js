const { backoffMs, shouldRetry } = require('../src/utils/emailLogic');
const templates = require('../src/utils/emailTemplates');
const { percentage, averageOf } = require('../src/utils/dashboardLogic');

describe('email retry logic', () => {
  test('first retry waits 30 seconds', () => expect(backoffMs(1)).toBe(30000));
  test('the wait doubles each time (1 minute)', () => expect(backoffMs(2)).toBe(60000));
  test('third retry waits 2 minutes', () => expect(backoffMs(3)).toBe(120000));
  test('the wait never goes above 1 hour', () => expect(backoffMs(20)).toBe(3600000));
  test('attempt 0 is treated as the first attempt', () => expect(backoffMs(0)).toBe(30000));
  test('retries while attempts are left', () => expect(shouldRetry(1, 5)).toBe(true));
  test('stops after the maximum attempts', () => expect(shouldRetry(5, 5)).toBe(false));
});

describe('email templates', () => {
  test('enrollment email mentions the course and has the link', () => {
    const m = templates.enrollment({ name: 'Ali', courseTitle: 'Web Basics', url: 'http://x.test/courses/1' });
    expect(m.subject).toContain('Web Basics');
    expect(m.text).toContain('http://x.test/courses/1');
  });

  test('HTML is escaped so names cannot inject markup', () => {
    const m = templates.enrollment({ name: '<script>alert(1)</script>', courseTitle: 'C', url: 'http://x.test' });
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('&lt;script&gt;');
  });

  test('escapeHtml handles quotes and ampersands', () => {
    expect(templates.escapeHtml(`a & "b" 'c'`)).toBe('a &amp; &quot;b&quot; &#39;c&#39;');
  });

  test('graded email says Passed at or above the passing mark', () => {
    const m = templates.assignmentGraded({
      name: 'Ali', assignmentTitle: 'Essay', courseTitle: 'C', marks: 80, passingMarks: 50, url: 'http://x.test',
    });
    expect(m.text).toContain('Result: Passed');
  });

  test('graded email says Not passed below the passing mark', () => {
    const m = templates.assignmentGraded({
      name: 'Ali', assignmentTitle: 'Essay', courseTitle: 'C', marks: 30, passingMarks: 50, url: 'http://x.test',
    });
    expect(m.text).toContain('Not passed');
  });

  test('certificate email contains the certificate ID and the verify link', () => {
    const m = templates.certificateIssued({
      name: 'Ali', courseTitle: 'C', certificateId: 'SF-AAAA-BBBB-CCCC-DDDD',
      verifyUrl: 'http://x.test/verify/SF-AAAA-BBBB-CCCC-DDDD', url: 'http://x.test/certificates',
    });
    expect(m.text).toContain('SF-AAAA-BBBB-CCCC-DDDD');
    expect(m.text).toContain('http://x.test/verify/SF-AAAA-BBBB-CCCC-DDDD');
  });

  test('password reset email has the link and the time limit', () => {
    const m = templates.passwordReset({ name: 'Ali', url: 'http://x.test/reset-password/abc', minutes: 30 });
    expect(m.text).toContain('http://x.test/reset-password/abc');
    expect(m.text).toContain('30 minutes');
  });

  test('instructor approval email has a subject', () => {
    const m = templates.instructorApproved({ name: 'Sara', url: 'http://x.test' });
    expect(m.subject).toMatch(/approved/i);
  });
});

describe('dashboard maths', () => {
  test('percentage is 0 when there is nothing to divide by', () => expect(percentage(0, 0)).toBe(0));
  test('percentage rounds to a whole number', () => {
    expect(percentage(1, 3)).toBe(33);
    expect(percentage(2, 3)).toBe(67);
  });
  test('percentage never goes above 100', () => expect(percentage(5, 3)).toBe(100));
  test('average is null when there is no data', () => expect(averageOf(0, 0)).toBeNull());
  test('average keeps one decimal', () => expect(averageOf(200, 3)).toBe(66.7));
  test('average of a single score is that score', () => expect(averageOf(100, 1)).toBe(100));
});
