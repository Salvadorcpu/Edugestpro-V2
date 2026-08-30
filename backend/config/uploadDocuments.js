const multer = require('multer');

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const allowed = ['image/', 'application/pdf'];
  if (!allowed.some((prefix) => file.mimetype.startsWith(prefix))) {
    return cb(new Error('Seuls les images et les fichiers PDF sont autorisés'));
  }
  cb(null, true);
}

const uploadDocuments = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024, files: 5 } });

module.exports = uploadDocuments;
