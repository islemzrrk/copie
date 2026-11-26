const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

// Les fichiers sont stockes sur le disque du serveur, sous un nom aleatoire.
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_SIZE = 50 * 1024 * 1024; // 50 Mo

// Liste blanche : pas de HTML, de SVG ni de script (risque d'execution dans le navigateur).
const FILE_TYPES = {
  '.pdf': { mime: 'application/pdf', type: 'pdf', inline: true },
  '.doc': { mime: 'application/msword', type: 'document' },
  '.docx': { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', type: 'document' },
  '.ppt': { mime: 'application/vnd.ms-powerpoint', type: 'document' },
  '.pptx': { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', type: 'document' },
  '.xls': { mime: 'application/vnd.ms-excel', type: 'document' },
  '.xlsx': { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', type: 'document' },
  '.txt': { mime: 'text/plain; charset=utf-8', type: 'document', inline: true },
  '.png': { mime: 'image/png', type: 'document', inline: true },
  '.jpg': { mime: 'image/jpeg', type: 'document', inline: true },
  '.jpeg': { mime: 'image/jpeg', type: 'document', inline: true },
  '.rtf': { mime: 'application/rtf', type: 'document' },
  '.odt': { mime: 'application/vnd.oasis.opendocument.text', type: 'document' },
  '.odp': { mime: 'application/vnd.oasis.opendocument.presentation', type: 'document' },
  '.ods': { mime: 'application/vnd.oasis.opendocument.spreadsheet', type: 'document' },
  '.csv': { mime: 'text/csv; charset=utf-8', type: 'document' },
  '.zip': { mime: 'application/zip', type: 'document' },
  '.gif': { mime: 'image/gif', type: 'document', inline: true },
  '.webp': { mime: 'image/webp', type: 'document', inline: true },
  '.mp3': { mime: 'audio/mpeg', type: 'audio', inline: true },
  '.mp4': { mime: 'video/mp4', type: 'video', inline: true },
  '.webm': { mime: 'video/webm', type: 'video', inline: true },
};

class UploadError extends Error {}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!FILE_TYPES[ext]) {
    return cb(new UploadError('Format non accepté. Formats autorisés : PDF, Word, PowerPoint, Excel, OpenDocument, texte, CSV, images, audio MP3, vidéos MP4 ou WebM, archives ZIP.'));
  }
  return cb(null, true);
}

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_SIZE, files: 1 } }).single('fichier');

// Middleware : reçoit le champ « fichier » et renvoie une erreur claire en francais.
function uploadFile(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof UploadError) return res.status(400).json({ message: err.message });
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Fichier trop volumineux (50 Mo maximum).'
        : 'Envoi du fichier impossible.';
      return res.status(400).json({ message });
    }
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  });
}

// ---------- Attestation de CAPES ----------
const ATTESTATION_TYPES = {
  '.pdf': { mime: 'application/pdf', inline: true },
  '.jpg': { mime: 'image/jpeg', inline: true },
  '.jpeg': { mime: 'image/jpeg', inline: true },
  '.png': { mime: 'image/png', inline: true },
};
const ATTESTATION_MAX = 10 * 1024 * 1024; // 10 Mo

const attestationUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => cb(null, `att-${crypto.randomBytes(16).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ATTESTATION_TYPES[ext]) return cb(new UploadError('L’attestation doit être un fichier PDF, JPG ou PNG.'));
    return cb(null, true);
  },
  limits: { fileSize: ATTESTATION_MAX, files: 1 },
}).single('attestation');

function receiveAttestation(req, res, next) {
  attestationUpload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof UploadError) return res.status(400).json({ message: err.message });
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Attestation trop volumineuse (10 Mo maximum).' : 'Envoi de l’attestation impossible.' });
    }
    console.error(err);
    return res.status(500).json({ message: 'Erreur serveur.' });
  });
}

// Pour l'inscription (JSON pour un élève, multipart pour un enseignant) : on ne lit le fichier
// que si la requête est multipart, et on supprime le fichier temporaire si la requête échoue.
function optionalAttestation(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  res.on('finish', () => {
    if (res.statusCode >= 400 && req.file) fs.unlink(req.file.path, () => {});
  });
  return receiveAttestation(req, res, next);
}

module.exports = {
  uploadFile, UPLOAD_DIR, FILE_TYPES, MAX_SIZE,
  receiveAttestation, optionalAttestation, ATTESTATION_TYPES,
};
