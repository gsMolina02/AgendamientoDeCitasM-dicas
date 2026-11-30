const { Router } = require('express');
const ctrl = require('../controllers/auth.controller');
const { autenticar } = require('../middlewares/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

router.post('/registro', asyncHandler(ctrl.registrarPaciente)); // RF-001
router.post('/verificar', asyncHandler(ctrl.verificarCuenta)); // RF-001
router.post('/reenviar-codigo', asyncHandler(ctrl.reenviarCodigo)); // RF-001
router.post('/login', asyncHandler(ctrl.login)); // RF-008
router.get('/perfil', autenticar, asyncHandler(ctrl.perfil));

module.exports = router;
