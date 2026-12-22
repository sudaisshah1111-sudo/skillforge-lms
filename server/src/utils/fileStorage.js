const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { UPLOAD_DIR } = require('../config/uploads');
const AppError = require('./AppError');


exports.saveBuffer = async (buffer, ext) => {
  const storedName = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, storedName), buffer, { flag: 'wx' });
  return storedName;
};


exports.filePathFor = (storedName) => path.join(UPLOAD_DIR, path.basename(storedName));

exports.removeStored = async (storedName) => {
  try {
    await fs.unlink(exports.filePathFor(storedName));
  } catch (err) {
    
  }
};


exports.sendStored = (res, next, submission) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(exports.filePathFor(submission.storedName), submission.originalName, (err) => {
    if (err && !res.headersSent) next(new AppError('File not found on the server.', 404));
  });
};


exports.publicSubmission = (doc) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.storedName;
  return obj;
};