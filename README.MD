# CitasMed – Sistema de Gestión de Citas Médicas (SGC)

| Capa | Tecnología |
|------|------------|
| Backend | Node.js 18+, Express, Sequelize, JWT, bcrypt, Nodemailer |
| Base de datos | Supabase (PostgreSQL) |
| Frontend | React 18 + Vite, React Router |

## Puesta en marcha

### 1. Backend
```bash
cd Backend
npm install
cp .env.example .env     # completar DATABASE_URL de Supabase y JWT_SECRET
npm run seed             # crea las tablas y el administrador inicial
npm run dev              # http://localhost:4000/api
npm test                 # pruebas de validaciones
```
`DATABASE_URL` se obtiene en Supabase → *Project Settings → Database → Connection string → URI*
(usar el **Session pooler** si la red no tiene IPv6). Con `DB_SYNC=true` Sequelize crea/ajusta las tablas al arrancar.

Si `SMTP_HOST` está vacío, los correos (p. ej. el código de activación) se imprimen en la consola del backend.

### 2. Frontend
```bash
cd Frontend
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

## Estructura del backend
```
Backend/src
├── config/        env.js (variables), db.js (conexión Sequelize a Supabase)
├── models/        Usuario.js; index.js registra modelos y relaciones
├── controllers/   lógica de cada caso de uso
├── routes/        rutas Express (montadas en /api)
├── middlewares/   autenticar (JWT), permitirRoles(...), errorHandler
├── services/      auth.service (hash, JWT, códigos), email.service
├── utils/         validaciones (cédula, contraseña...), HttpError, asyncHandler
└── seed/          admin.js
```
Para proteger una ruta: `router.get('/x', autenticar, permitirRoles('medico'), asyncHandler(ctrl.x))`.
Para devolver errores: `throw new HttpError(400, 'mensaje', { campo: 'detalle' })`.

## API implementada
| Método | Ruta | RF | Descripción |
|--------|------|----|-------------|
| POST | `/api/auth/registro` | RF-001 | Registro de paciente (queda `pendiente`, envía código de 6 dígitos, expira en 15 min) |
| POST | `/api/auth/verificar` | RF-001 | Activa la cuenta con `{ email, codigo }` |
| POST | `/api/auth/reenviar-codigo` | RF-001 | Reenvía un código nuevo |
| POST | `/api/auth/login` | RF-008 | Devuelve `{ token, usuario }`; bloquea cuentas pendientes/inactivas/rechazadas |
| GET | `/api/auth/perfil` | RF-008 | Usuario autenticado (header `Authorization: Bearer <token>`) |

## Avance por requisito
| RF | Descripción | Estado |
|----|-------------|--------|
| RF-001 | Registro de paciente y verificación por correo | ✅ Hecho |
| RF-008 | Autenticación e inicio de sesión (JWT + roles) | ✅ Hecho |
| RF-002 | Agendar cita | ⏳ Pendiente |
| RF-003 | Auto-registro de médico (con licencia adjunta) | ⏳ Pendiente |
| RF-004 | Calendario laboral del médico | ⏳ Pendiente |
| RF-005 | Registrar asistencia (Atendida / Inasistencia) | ⏳ Pendiente |
| RF-006 | Aprobación de médicos por el administrador | 🎨 Interfaz lista con datos de ejemplo (falta API) |
| RF-007 | Reportes estadísticos | ⏳ Pendiente |
| RF-009 | Cancelar cita | ⏳ Pendiente |
| RF-010 | Notificaciones y recordatorio 24 h | ⏳ Pendiente (base de correo lista en `email.service.js`) |
| RF-011 | Re-agendar con agente de IA | ⏳ Pendiente |
| RF-012 | Parámetros del agente de IA | 🎨 Interfaz lista con datos de ejemplo (falta API) |
| RF-013 | Baja lógica de cuentas | 🎨 Interfaz lista con datos de ejemplo (falta API; el middleware ya revoca sesiones) |
| RF-014 | Recuperación de contraseña | ⏳ Pendiente |
| RF-015 | Bloqueo preventivo de turnos | ⏳ Pendiente |

## Panel de administración (frontend)
Las pantallas de `Frontend/src/pages/admin/` usan datos de ejemplo de `Frontend/src/data/demoAdmin.js`.
Para conectarlas al backend, reemplazar esos datos por llamadas con `api()` de `src/api/client.js`.
El componente `Layout` (barra superior + menú lateral) se puede reutilizar para los paneles de paciente y médico.

## Flujo de trabajo con Git
- Trabajar en la rama `Desarrollo` (o en ramas `feature/<rf>` que salen de ella).
- Mensajes de commit descriptivos, p. ej. `feat(RF-004): calendario laboral del médico`.
- No subir el archivo `.env` (ya está en `.gitignore`).
