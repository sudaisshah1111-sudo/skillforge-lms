
const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const renderHtml = ({ heading, lines, buttonLabel, url }) => {
  const paragraphs = lines
    .map((l) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(l)}</p>`)
    .join('');
  const button = url
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="background:#1e3a5f;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold;display:inline-block;">${escapeHtml(buttonLabel)}</a></p><p style="font-size:12px;color:#64748b;">Or open this link: ${escapeHtml(url)}</p>`
    : '';
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px;"><h2 style="color:#1e3a5f;margin-top:0;">${escapeHtml(heading)}</h2>${paragraphs}${button}<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 12px;"><p style="font-size:12px;color:#94a3b8;margin:0;">SkillForge LMS</p></div>`;
};

const build = ({ subject, heading, lines, buttonLabel, url }) => ({
  subject,
  text: [...lines, url ? `\n${buttonLabel}: ${url}` : '', '\n- SkillForge LMS'].join('\n'),
  html: renderHtml({ heading, lines, buttonLabel, url }),
});

exports.escapeHtml = escapeHtml;

exports.enrollment = ({ name, courseTitle, url }) =>
  build({
    subject: `You're enrolled in ${courseTitle}`,
    heading: 'Enrollment confirmed',
    lines: [`Hi ${name},`, `You are now enrolled in "${courseTitle}". Happy learning!`],
    buttonLabel: 'Open the course',
    url,
  });

exports.assignmentGraded = ({ name, assignmentTitle, courseTitle, marks, passingMarks, url }) =>
  build({
    subject: `Your assignment was graded: ${assignmentTitle}`,
    heading: 'Assignment graded',
    lines: [
      `Hi ${name},`,
      `Your submission for "${assignmentTitle}" in "${courseTitle}" has been graded.`,
      `Marks: ${marks}/100 (passing mark: ${passingMarks})`,
      marks >= passingMarks ? 'Result: Passed' : "Result: Not passed yet. Please read your instructor's feedback.",
    ],
    buttonLabel: 'View your feedback',
    url,
  });

exports.certificateIssued = ({ name, courseTitle, certificateId, verifyUrl, url }) =>
  build({
    subject: `Your certificate for ${courseTitle} is ready`,
    heading: 'Congratulations!',
    lines: [
      `Hi ${name},`,
      `You completed "${courseTitle}" and your certificate is ready to download.`,
      `Certificate ID: ${certificateId}`,
      `Anyone can verify it here: ${verifyUrl}`,
    ],
    buttonLabel: 'Download your certificate',
    url,
  });

exports.passwordReset = ({ name, url, minutes }) =>
  build({
    subject: 'Reset your SkillForge password',
    heading: 'Password reset',
    lines: [
      `Hi ${name},`,
      `We received a request to reset your password. This link works for ${minutes} minutes and can be used once.`,
      'If you did not ask for this, you can safely ignore this email.',
    ],
    buttonLabel: 'Choose a new password',
    url,
  });

exports.instructorApproved = ({ name, url }) =>
  build({
    subject: 'Your instructor account was approved',
    heading: 'Welcome aboard',
    lines: [`Hi ${name},`, 'An administrator approved your instructor account. You can now publish courses.'],
    buttonLabel: 'Go to your dashboard',
    url,
  });