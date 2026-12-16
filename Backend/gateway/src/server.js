// API Gateway: única entrada pública del backend (el frontend usa http://localhost:4000/api).
const { crearGateway } = require('./app');

const puerto = Number(process.env.PUERTO_GATEWAY || process.env.PORT) || 4000;
crearGateway().listen(puerto, () => console.log(`[gateway] API CitasMed en http://localhost:${puerto}/api`));
