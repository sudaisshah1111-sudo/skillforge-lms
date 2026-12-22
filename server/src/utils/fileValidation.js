const path = require('path');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ['pdf', 'zip', 'png', 'jpg', 'jpeg', 'gif', 'webp'];


const detectFileType = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return null;
  const starts = (bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);

  if (starts([0x25, 0x50, 0x44, 0x46])) return { ext: 'pdf', mime: 'application/pdf' };
  if (starts([0x50, 0x4b, 0x03, 0x04]) || starts([0x50, 0x4b, 0x05, 0x06])) {
    return { ext: 'zip', mime: 'application/zip' };
  }
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { ext: 'png', mime: 'image/png' };
  if (starts([0xff, 0xd8, 0xff])) return { ext: 'jpg', mime: 'image/jpeg' };
  if (starts([0x47, 0x49, 0x46, 0x38])) return { ext: 'gif', mime: 'image/gif' };
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
};

const getExtension = (name) => path.extname(String(name || '')).slice(1).toLowerCase();


const extensionMatches = (claimed, detected) => (claimed === 'jpeg' ? 'jpg' : claimed) === detected;


const sanitizeFilename = (name) => {
  const base = path.basename(String(name || 'file').replace(/\\/g, '/'));
  const cleaned = base.replace(/[^A-Za-z0-9._ -]/g, '_').replace(/^\.+/, '').slice(0, 100);
  return cleaned || 'file';
};

// Full upload check. Returns { error } or { type, safeName }
const validateUpload = (file) => {
  if (!file || !file.buffer) {
    return { error: 'Please choose a file to upload (form field name: file).' };
  }
  if (file.size > MAX_FILE_SIZE) return { error: 'File is too large. Maximum size is 5 MB.' };

  const claimed = getExtension(file.originalname);
  if (!ALLOWED_EXTENSIONS.includes(claimed)) {
    return { error: 'Only PDF, ZIP and image files (PNG, JPG, GIF, WEBP) are allowed.' };
  }

  const type = detectFileType(file.buffer);
  if (!type) return { error: 'File content is not a valid PDF, ZIP or image.' };
  if (!extensionMatches(claimed, type.ext)) {
    return { error: 'File content does not match its extension.' };
  }
  return { type, safeName: sanitizeFilename(file.originalname) };
};

module.exports = {
  MAX_FILE_SIZE,
  ALLOWED_EXTENSIONS,
  detectFileType,
  getExtension,
  extensionMatches,
  sanitizeFilename,
  validateUpload,
};