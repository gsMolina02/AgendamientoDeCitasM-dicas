const { Router } = require('express');

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));
router.use('/auth', require('./auth.routes'));

const agenda = require('./agenda.routes');
router.use('/medicos', agenda.medicos);
router.use('/calendario', agenda.calendario);
router.use('/citas', agenda.citas);
router.use('/agente', agenda.agente);

// Pendiente (ver README): /reportes, /admin

module.exports = router;
