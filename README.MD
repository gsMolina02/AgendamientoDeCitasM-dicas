# CitasMed – Sistema de Gestión de Citas Médicas (SGC)

| Capa | Tecnología |
|------|------------|
| Backend | Node.js 18+, Express, Sequelize, JWT, bcrypt, Nodemailer, Anthropic SDK (agente IA) |
| Base de datos | Supabase (PostgreSQL) |
| Frontend | React 18 + Vite, React Router |

## Puesta en marcha

### 1. Backend
```bash
cd Backend
npm install
cp .env.example .env     # completar DATABASE_URL de Supabase y JWT_SECRET
npm run seed             # crea las tablas, el administrador y un médico demo
npm run dev              # http://localhost:4000/api
npm test                 # pruebas unitarias (validaciones y reglas del calendario)
```
`DATABASE_URL` se obtiene en Supabase → *Project Settings → Database → Connection string → URI*
(usar el **Session pooler** si la red no tiene IPv6). Con `DB_SYNC=true` Sequelize crea/ajusta las tablas al arrancar.

Si `SMTP_HOST` está vacío, los correos (p. ej. el código de activación) se imprimen en la consola del backend.

Usuarios del seed: `admin@citasmed.local` / `ADMIN_PASSWORD` y `medico@citasmed.local` / `MEDICO_DEMO_PASSWORD`
(por defecto `Medico#2026`; atiende L-V 08:00-16:00, turnos de 30 min, almuerzo 12:00-13:00, modalidad mixta).

Agente IA (RF-011): requiere credenciales de Anthropic: `ant auth login` o la variable `ANTHROPIC_API_KEY` en `.env`.
Sin credenciales el resto del sistema funciona y `/api/agente/mensaje` responde 503 con `fallback: true`.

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
├── models/        Usuario, PerfilMedico, HorarioMedico, Cita, ReservaTemporal, Notificacion, ConfigAgente
│                  (index.js registra modelos y relaciones)
├── controllers/   lógica de cada caso de uso
├── routes/        rutas Express (montadas en /api)
├── middlewares/   autenticar (JWT), permitirRoles(...), errorHandler
├── services/      auth, email, calendario (RF-004), citas (RF-002/015), notificaciones (RF-010), agente (RF-011)
├── jobs/          tareas.js: cada 5 min envía recordatorios 24 h y limpia reservas vencidas
├── utils/         validaciones, tiempo (zona horaria Ecuador), agenda (generación de bloques), HttpError, asyncHandler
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
| GET | `/api/medicos` | RF-002 | Médicos activos con calendario: `[{ id, nombres, consultorio, direccion, modalidad, diasAtencion }]` |
| GET | `/api/medicos/:id/disponibilidad?desde&hasta` | RF-002 | Turnos libres por día (por defecto 14 días): `{ dias: [{ fecha, diaSemana, bloques: [{ inicio, hora, horaFin, modalidad }] }] }` |
| GET | `/api/calendario` | RF-004 | (médico) Configuración semanal actual |
| PUT | `/api/calendario` | RF-004 | (médico) `{ dias: [{ diaSemana 0-6, horaInicio, horaFin, duracionMin, descansoMin, almuerzoInicio, almuerzoFin, modalidad }] }`. 400 con errores por día; 409 si deja citas fuera (`detalles.citas`) |
| GET | `/api/calendario/agenda?desde&hasta` | RF-004 | (médico) Bloques con `estado: libre / reservado / ocupado` y la cita (por defecto 7 días) |
| POST | `/api/citas/reservas` | RF-015 | (paciente) `{ medicoId, inicio }` aparta el turno 5 min → `{ id, expiraEn, segundosRestantes, modalidad }`. 409 si otro lo apartó |
| DELETE | `/api/citas/reservas/:id` | RF-015 | (paciente) Libera la reserva (al cancelar el formulario) |
| POST | `/api/citas` | RF-002 | (paciente) `{ reservaId, motivo, telefonoContacto, modalidad: presencial/virtual }` → cita con dirección o enlace Jitsi. 410 si la reserva expiró |
| GET | `/api/citas/mias?estado&desde=hoy` | — | Citas del paciente o del médico autenticado |
| GET | `/api/agente` | RF-011 | (paciente) `{ activo, mensaje }` de bienvenida |
| POST | `/api/agente/mensaje` | RF-011 | (paciente) `{ mensaje, historial: [{ rol: paciente/asistente, texto }] }` → `{ respuesta, citasReagendadas }`. 503/403 con `detalles.fallback` → mostrar enlace al agendamiento estándar |

Flujo de agendamiento en el frontend: elegir médico → `GET disponibilidad` → al hacer clic en un turno `POST reservas`
(mostrar cuenta regresiva con `segundosRestantes`) → formulario → `POST /api/citas`. Si el usuario sale del formulario, `DELETE reservas/:id`.

Las notificaciones por correo (confirmación, cancelación, reprogramación y recordatorio 24 h) se registran en la tabla
`notificaciones`. Para notificar desde un caso de uso nuevo: `notificarCita(citaId, 'cancelacion')` de `services/notificaciones.service.js`.

## Avance por requisito
| RF | Descripción | Estado |
|----|-------------|--------|
| RF-001 | Registro de paciente y verificación por correo | ✅ Hecho |
| RF-008 | Autenticación e inicio de sesión (JWT + roles) | ✅ Hecho |
| RF-002 | Agendar cita | ✅ API lista (falta interfaz) |
| RF-003 | Auto-registro de médico (con licencia adjunta) | ⏳ Pendiente |
| RF-004 | Calendario laboral del médico | ✅ API lista (falta interfaz) |
| RF-005 | Registrar asistencia (Atendida / Inasistencia) | ⏳ Pendiente |
| RF-006 | Aprobación de médicos por el administrador | 🎨 Interfaz lista con datos de ejemplo (falta API) |
| RF-007 | Reportes estadísticos | ⏳ Pendiente |
| RF-009 | Cancelar cita | ⏳ Pendiente |
| RF-010 | Notificaciones y recordatorio 24 h | ✅ Hecho (confirmación, reprogramación, recordatorio; cancelación lista para RF-009) |
| RF-011 | Re-agendar con agente de IA | ✅ API lista (falta interfaz de chat) |
| RF-012 | Parámetros del agente de IA | 🎨 Interfaz lista con datos de ejemplo (falta API) |
| RF-013 | Baja lógica de cuentas | 🎨 Interfaz lista con datos de ejemplo (falta API; el middleware ya revoca sesiones) |
| RF-014 | Recuperación de contraseña | ⏳ Pendiente |
| RF-015 | Bloqueo preventivo de turnos | ✅ API lista (falta cuenta regresiva en la interfaz) |

## Tareas pendientes
**Backend**
- RF-003: `POST /api/auth/registro-medico` (multipart con licencia; crear `Usuario` rol `medico` estado `pendiente` + `PerfilMedico`).
- RF-005: `PATCH /api/citas/:id/asistencia` (médico; solo citas propias del día, estado `atendida` / `inasistencia` + `observaciones`).
- RF-006: `GET /api/admin/medicos?estado=pendiente`, `PATCH /api/admin/medicos/:id` (aprobar → `activa`, rechazar → `rechazada`).
- RF-007: `GET /api/reportes` (conteos de `citas` por estado, médico y día).
- RF-009: `PATCH /api/citas/:id/cancelar` (`estado = 'cancelada'`, `motivoCancelacion`, `canceladaPor`; luego `notificarCita(id, 'cancelacion')`).
- RF-012: `GET/PUT /api/admin/agente` sobre `ConfigAgente.obtener()`, validando con `ConfigAgente.RANGOS`.
- RF-013: `PATCH /api/admin/usuarios/:id/estado` (baja lógica → `inactiva`).
- RF-014: recuperación de contraseña con código por correo (reutilizar el esquema del código de activación).

**Frontend**
- Paciente: elegir médico y turno, cuenta regresiva de la reserva, formulario de cita, "Mis citas", chat con el agente.
- Médico: editor del horario semanal (mostrar errores por día y el 409 con las citas afectadas), agenda semanal y del día, marcar asistencia.
- Conectar las pantallas del administrador a la API.

## Panel de administración (frontend)
Las pantallas de `Frontend/src/pages/admin/` usan datos de ejemplo de `Frontend/src/data/demoAdmin.js`.
Para conectarlas al backend, reemplazar esos datos por llamadas con `api()` de `src/api/client.js`.
El componente `Layout` (barra superior + menú lateral) se puede reutilizar para los paneles de paciente y médico.

## Flujo de trabajo con Git
- Trabajar en la rama `Desarrollo` (o en ramas `feature/<rf>` que salen de ella).
- Mensajes de commit descriptivos, p. ej. `feat(RF-004): calendario laboral del médico`.
- No subir el archivo `.env` (ya está en `.gitignore`).

## Integración y entrega continua (CI/CD)

**CI** (`.github/workflows/ci.yml`): se ejecuta en cada push a `Desarrollo`, `Pruebas` y `master`, y en cada pull request hacia `Pruebas` y `master`.

| Job | Qué valida |
|---|---|
| `validar-backend` | ESLint, pruebas unitarias (`node --test`) y reporte de cobertura (artefacto `cobertura-backend`). |
| `validar-frontend` | ESLint y build de Vite (artefacto `frontend-dist`). |
| `integracion-postgres` | Levanta la API contra un PostgreSQL 17 efímero, ejecuta `npm run seed` y la prueba de humo `npm run test:humo` (login, JWT y roles). Nunca usa Supabase. |

**CD** (`.github/workflows/release.yml`): al subir un tag `vX.Y.Z` creado sobre `master`, repite el CI completo y publica un GitHub Release con `citasmed-frontend-vX.Y.Z.zip`, `citasmed-backend-vX.Y.Z.tar.gz` y sus sumas SHA-256.

Flujo: `Desarrollo` → PR a `Pruebas` → PR a `master` → tag de versión:

```bash
git checkout master && git pull
git tag -a v0.1.0 -m "Descripción de la versión"
git push origin v0.1.0
```

Para que el frontend publicado apunte a la API real, define la variable de repositorio `VITE_API_URL` (Settings → Secrets and variables → Actions → Variables).

Comandos locales equivalentes: `npm run lint`, `npm test`, `npm run test:cov` (Backend) y `npm run lint`, `npm run build` (Frontend). Para la prueba de humo local contra un PostgreSQL sin SSL usa `DB_SSL=false`.
