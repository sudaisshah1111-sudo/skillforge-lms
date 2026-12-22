const Certificate = require('../models/Certificate');
const Enrollment = require('../models/Enrollment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getEligibility, issueCertificate } = require('../utils/certificateService');
const { buildCertificatePdf } = require('../utils/certificatePdf');
const { normalizeCertificateId, isValidCertificateIdFormat } = require('../utils/certificateLogic');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');


const summary = (c) => ({
  certificateId: c.certificateId,
  courseId: c.course,
  courseTitle: c.courseTitle,
  studentName: c.studentName,
  instructorName: c.instructorName,
  completedAt: c.completedAt,
  issuedAt: c.createdAt,
  status: c.status,
});


exports.getCertificateEligibility = asyncHandler(async (req, res) => {
  const enrolled = await Enrollment.exists({ student: req.user._id, course: req.params.id });
  if (!enrolled) throw new AppError('You are not enrolled in this course.', 403);

  const result = await getEligibility(req.user._id, req.params.id);
  const existing = await Certificate.findOne({ student: req.user._id, course: req.params.id })
    .select('certificateId status createdAt')
    .lean();

  res.json({
    success: true,
    ...result,
    certificate: existing
      ? { certificateId: existing.certificateId, status: existing.status, issuedAt: existing.createdAt }
      : null,
  });
});


exports.claimCertificate = asyncHandler(async (req, res) => {
  const { certificate, created } = await issueCertificate(req.user, req.params.id);
  if (certificate.status === 'revoked') {
    throw new AppError('This certificate was revoked by an administrator.', 403);
  }
  res.status(created ? 201 : 200).json({
    success: true,
    message: created ? 'Certificate issued.' : 'You already have a certificate for this course.',
    certificate: summary(certificate),
  });
});


exports.listMyCertificates = asyncHandler(async (req, res) => {
  const certificates = await Certificate.find({ student: req.user._id }).sort('-createdAt').lean();
  res.json({ success: true, count: certificates.length, certificates: certificates.map(summary) });
});


exports.downloadCertificate = asyncHandler(async (req, res) => {
  const id = normalizeCertificateId(req.params.certificateId);
  // Filtering by student: someone else's certificate looks like it does not exist (404)
  const cert = await Certificate.findOne({ certificateId: id, student: req.user._id });
  if (!cert) throw new AppError('Certificate not found.', 404);
  if (cert.status === 'revoked') {
    throw new AppError('This certificate was revoked and can no longer be downloaded.', 403);
  }

  const pdf = await buildCertificatePdf(cert);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="certificate-${cert.certificateId}.pdf"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(pdf);
});


exports.verifyCertificate = asyncHandler(async (req, res) => {
  const id = normalizeCertificateId(req.params.certificateId);
  const invalid = {
    success: false,
    status: 'invalid',
    message: 'No certificate was found with this ID.',
  };

 
  if (!isValidCertificateIdFormat(id)) return res.status(404).json(invalid);
  const cert = await Certificate.findOne({ certificateId: id }).lean();
  if (!cert) return res.status(404).json(invalid);

  
  const details = {
    certificateId: cert.certificateId,
    studentName: cert.studentName,
    courseTitle: cert.courseTitle,
    instructorName: cert.instructorName,
    completedAt: cert.completedAt,
    issuedAt: cert.createdAt,
  };

  if (cert.status === 'revoked') {
    return res.json({
      success: true,
      status: 'revoked',
      message: 'This certificate has been revoked and is no longer valid.',
      certificate: details,
      revokedAt: cert.revokedAt,
    });
  }
  res.json({ success: true, status: 'valid', message: 'This certificate is valid.', certificate: details });
});


exports.adminListCertificates = asyncHandler(async (req, res) => {
  const filter = {};
  if (['valid', 'revoked'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ certificateId: rx }, { studentName: rx }, { courseTitle: rx }];
  }

  const certificates = await Certificate.find(filter)
    .sort('-createdAt')
    .populate('student', 'email')
    .lean();

  res.json({
    success: true,
    count: certificates.length,
    certificates: certificates.map((c) => ({
      ...summary(c),
      studentEmail: c.student ? c.student.email : null,
      revokedAt: c.revokedAt || null,
      revokeReason: c.revokeReason || '',
    })),
  });
});


exports.adminRevokeCertificate = asyncHandler(async (req, res) => {
  const id = normalizeCertificateId(req.params.certificateId);
  const cert = await Certificate.findOne({ certificateId: id });
  if (!cert) throw new AppError('Certificate not found.', 404);
  if (cert.status === 'revoked') throw new AppError('This certificate is already revoked.', 409);

  cert.status = 'revoked';
  cert.revokedAt = new Date();
  cert.revokedBy = req.user._id;
  cert.revokeReason = String(req.body.reason || '').trim().slice(0, 500);
  await cert.save();

  res.json({
    success: true,
    message: 'Certificate revoked.',
    certificate: { ...summary(cert), revokedAt: cert.revokedAt, revokeReason: cert.revokeReason },
  });
});