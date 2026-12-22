const multer = require('multer');
const AppError = require('../utils/AppError');
const { MAX_FILE_SIZE } = require('../utils/fileValidation');


const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
}).single('file');


module.exports = (req, res, next) => {
  uploader(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('File is too large. Maximum size is 5 MB.', 413));
    }
    return next(new AppError('Upload failed. Send exactly one file in the field named "file".', 400));
  });
};