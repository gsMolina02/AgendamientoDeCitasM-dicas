const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { HttpError } = require('@citasmed/compartido');

const DIRECTORIO_LICENCIAS = path.resolve(__dirname, '..', '..', 'uploads', 'licencias');
const EXTENSIONES = new Set(['.pdf']);
const MIMES = new Set(['application/pdf']);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const FIRMA_PDF = '%PDF-';

// Valida la cabecera binaria (Magic Bytes) para evitar archivos renombrados a .pdf.
function esPdfValido(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length >= FIRMA_PDF.length && buffer.subarray(0, FIRMA_PDF.length).toString('ascii') === FIRMA_PDF;
}

async function verificarFirmaPdf(rutaArchivo) {
  const handle = await fs.promises.open(rutaArchivo, 'r');
  try {
    const buffer = Buffer.alloc(FIRMA_PDF.length);
    const { bytesRead } = await handle.read(buffer, 0, FIRMA_PDF.length, 0);
    return bytesRead === FIRMA_PDF.length && esPdfValido(buffer);
  } finally {
    await handle.close();
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      fs.mkdirSync(DIRECTORIO_LICENCIAS, { recursive: true });
      cb(null, DIRECTORIO_LICENCIAS);
    } catch (err) {
      cb(err);
    }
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
      return cb(new HttpError(400, 'Archivo de licencia inválido', { licencia: 'Adjunte su licencia profesional en formato PDF (máx. 5 MB)' }));
    }
    return cb(null, true);
  },
});

// Middleware para subir y validar la firma binaria PDF de la licencia profesional (RF-003).
function subirLicencia(req, res, next) {
  upload.single('licencia')(req, res, async (err) => {
    if (err) {
      if (err instanceof HttpError) return next(err);
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return next(new HttpError(400, 'Archivo demasiado grande', { licencia: 'La licencia no puede superar 5 MB' }));
      }
      return next(new HttpError(400, 'No se pudo procesar el archivo de licencia', { licencia: err.message }));
    }

    if (!req.file) return next();

    try {
      const valido = await verificarFirmaPdf(req.file.path);
      if (!valido) {
        await fs.promises.unlink(req.file.path).catch(() => {});
        req.file = undefined;
        return next(
          new HttpError(400, 'Archivo de licencia inválido', {
            licencia: 'El archivo adjunto no corresponde a un documento PDF válido',
          })
        );
      }
      return next();
    } catch {
      await fs.promises.unlink(req.file.path).catch(() => {});
      req.file = undefined;
      return next(new HttpError(400, 'No se pudo validar el archivo PDF de licencia'));
    }
  });
}

module.exports = { subirLicencia, DIRECTORIO_LICENCIAS, esPdfValido, verificarFirmaPdf };
