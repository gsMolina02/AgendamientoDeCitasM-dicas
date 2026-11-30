const { Router } = require('express');

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));
router.use('/auth', require('./auth.routes'));

// Pendiente (ver README): /medicos, /calendario, /citas, /reportes, /admin, /agente

module.exports = router;
