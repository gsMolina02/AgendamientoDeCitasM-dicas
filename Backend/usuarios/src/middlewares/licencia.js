const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { HttpError } = require('@citasmed/compartido');

const DIRECTORIO_LICENCIAS = path.resolve(__dirname, '..', '..', 'uploads', 'licencias');
const EXTENSIONES = new Set(['.pdf', '.jpg', '.jpeg', '.png']);
const MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(DIRECTORIO_LICENCIAS, { recursive: true });
    cb(null, DIRECTORIO_LICENCIAS);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `licencia-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!EXTENSIONES.has(ext) || !MIMES.has(file.mimetype)) {
      return cb(new HttpError(400, 'Archivo de licencia inválido', { licencia: 'Adjunte un archivo PDF, JPG o PNG' }));
    }
    return cb(null, true);
  },
});

// Middleware para subir la licencia profesional del médico (RF-003).
function subirLicencia(req, res, next) {
  upload.single('licencia')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof HttpError) return next(err);
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new HttpError(400, 'Archivo demasiado grande', { licencia: 'La licencia no puede superar 5 MB' }));
    }
    return next(new HttpError(400, 'No se pudo procesar el archivo de licencia', { licencia: err.message }));
  });
}

module.exports = { subirLicencia, DIRECTORIO_LICENCIAS };
