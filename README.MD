# CitasMed – Sistema de Gestión de Citas Médicas (SGC)

| Capa | Tecnología |
|------|------------|
| Backend (Node.js) | Node.js 18+ (Docker: Node 22), Express 4, Sequelize 6, JWT, bcrypt, Multer, Nodemailer (Resend), Anthropic SDK |
| Backend (Python) | Python 3.12, FastAPI, Uvicorn, psycopg 3, PyJWT, httpx, ReportLab (MS4 Reportes) |
| Arquitectura | API Gateway + 4 microservicios (políglota Node.js + Python), npm workspaces, Docker Compose |
| Base de datos | Supabase (PostgreSQL 17), un esquema por microservicio |
| Frontend | React 18 + Vite + Tailwind, React Router |

## Arquitectura

```
                      Frontend (React, http://localhost:5173)
                                    |
                                    |  HTTP  /api/...   (JWT en Authorization)
                                    v
                    +-------------------------------+
                    |   API Gateway  :4000          |   única entrada pública
                    |   CORS, enrutamiento,         |   GET /api/health = salud de los 4
                    |   no reenvía /internal        |
                    +-------------------------------+
            ___________|________|___________|___________
           |                    |           |           |
      /api/auth,           /api/medicos,  /api/       /api/reportes
      /api/admin/          /calendario,   notificac.
      usuarios, medicos    /citas, /agente,
                           /admin/agente
           v                    v           v           v
    +--------------+   +--------------+  +----------+  +------------------+
    | MS1 Usuarios |   | MS2 Citas    |  | MS3      |  | MS4 Reportes     |
    | Node.js:4001 |   | Node.js:4002 |  | Notif.   |  | Python/FastAPI   |
    |              |<--| valida cuenta|  | Node:4003|  | :4004            |
    | registro,    |   | y pide datos |  |          |  |                  |
    | login, JWT,  |   | de usuarios  |->| correos  |  | KPIs, gráficas,  |
    | licencias,   |-->| calendario,  |  | (Resend),|  | exportación PDF  |
    | bajas, admin |   | citas, IA    |  | bitácora |  | y CSV            |
    +--------------+   +--------------+  +----------+  +------------------+
           |                  |               |              |
    esquema "usuarios"  esquema "citas" esquema "notif."  lectura citas + HTTP MS1
           \__________________|_______________|______________/
                            Supabase (PostgreSQL)

  ---> llamadas internas HTTP a /internal/* con el header x-servicio-token
       MS1 -> MS3  POST /internal/correos/{activacion,recuperacion,solicitud-medico,estado-cuenta}
       MS1 -> MS2  GET  /internal/citas/conteo-agendadas, POST /internal/citas/cancelar-por-baja
       MS2 -> MS1  GET  /internal/usuarios/:id, ?ids=, /internal/medicos
       MS2 -> MS3  POST /internal/citas (confirmación, reprogramación, cancelación, recordatorio)
       MS3 -> MS1  GET  /internal/usuarios/:id (validar sesión del admin)
       MS4 -> MS1  GET  /internal/usuarios/:id, ?ids=, /internal/usuarios/resumen
```

- **Cada servicio es dueño de sus tablas.** Ninguno lee el esquema de otro; entre servicios se guarda solo el id
  (por ejemplo `cita.paciente_id`) y los datos se piden por HTTP.
- **Autenticación.** MS1 firma el JWT. Cada servicio lo valida con la misma `JWT_SECRET` y confirma con MS1 que la cuenta
  siga activa (caché de 30 s). Una baja (RF-013) revoca la sesión en los tres servicios.
- **Rutas internas.** `/internal/*` solo acepta peticiones con `x-servicio-token = SERVICIO_TOKEN`. El gateway no las
  reenvía y en Docker los servicios no se publican fuera de la red interna.
- **Correos sin bloquear.** MS2 avisa a MS3, que responde 202 y envía en segundo plano con 3 reintentos. Agendar una cita
  no depende de que el correo salga (RF-010 3.1).
- **Recordatorios.** Un job de MS2 detecta cada 5 min las citas de las próximas 24 h y se las envía a MS3 con tipo
  `recordatorio`. El mismo job limpia las reservas temporales vencidas.

## Base de datos

El modelo físico está en [Backend/bd/agendamientoCitas.sql](Backend/bd/agendamientoCitas.sql) (PostgreSQL; corrige el
modelo original que estaba generado para MySQL 5.0). Es la fuente de la estructura: con `DB_SYNC=true` cada servicio crea las tablas que
falten con exactamente las mismas columnas, índices y llaves, pero **nunca modifica tablas existentes**. Cualquier cambio
de estructura se hace en el script.

| Esquema | Servicio | Tablas |
|---|---|---|
| `usuarios` | MS1 | `persona`, `usuario`, `rol`, `poseer`, `token_verificacion`, `paciente`, `medico`, `administrador` |
| `citas` | MS2 | `horario_laboral`, `bloque_horario`, `cita`, `cita_cancelada`, `reagendamiento`, `agente_ia`, `conversacion_agente_ia`, `mensaje_agente_ia` |
| `notificaciones` | MS3 | `notificacion` |

- `persona`, `usuario` y `rol` son tablas separadas; `poseer` es la relación N:M usuario–rol.
- `paciente`, `medico` y `administrador` comparten la llave primaria con `usuario` (`medico_id = usuario_id`), por eso
  MS2 guarda directamente el id que viene en el JWT.
- `bloque_horario` es la reserva temporal de un turno (RF-015). El índice único `reservas_turno_unico` impide que dos
  pacientes aparten el mismo turno; el índice parcial `citas_turno_unico` impide dos citas agendadas en el mismo turno.

Para crear la base desde cero (borra y recrea solo los tres esquemas; no toca `public`):
```bash
cd Backend
psql "$DATABASE_URL" -f bd/agendamientoCitas.sql
npm run seed
```

## Puesta en marcha

### Variables de entorno
```bash
cd Backend
cp .env.example .env
```
Completar `DATABASE_URL` (Supabase → *Project Settings → Database → Connection string → URI*, usar el **Session pooler**
si la red no tiene IPv6), `JWT_SECRET` y `SERVICIO_TOKEN` (clave larga y aleatoria:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Si `SMTP_HOST` está vacío, los correos se
imprimen en la consola de MS3.

### Opción A: con Docker (recomendada)
```bash
cd Backend && npm install && npm run seed && cd ..   # datos iniciales (una sola vez)
docker compose up --build                            # http://localhost:4000/api
```
Solo el gateway queda publicado en el puerto 4000. `docker compose ps` muestra la salud de cada servicio y
`docker compose logs -f citas` sus registros. Dentro de Docker el agente IA necesita `ANTHROPIC_API_KEY` en `Backend/.env`
(el perfil de `ant auth login` del equipo no existe dentro del contenedor).

### Opción B: sin Docker
```bash
cd Backend
npm install
npm run seed         # roles, administrador, médico demo, horario y configuración del agente
npm run dev:todos    # arranca usuarios, citas, notificaciones y gateway (con --watch: npm run dev:todos -- --watch)
```
También se puede arrancar cada proceso por separado: `npm run start:usuarios`, `start:citas`, `start:notificaciones`,
`start:gateway`.

### Frontend
```bash
cd Frontend
npm install
cp .env.example .env
npm run dev          # http://localhost:5173  (usa http://localhost:4000/api, igual que antes)
```

Usuarios del seed: `admin@citasmed.local` / `ADMIN_PASSWORD` y `medico@citasmed.local` / `MEDICO_DEMO_PASSWORD`
(por defecto `Medico#2026`; atiende L-V 08:00-16:00, turnos de 30 min, almuerzo 12:00-13:00, modalidad mixta).

Agente IA (RF-011): credenciales de Anthropic con `ant auth login` o `ANTHROPIC_API_KEY`. Sin credenciales el resto del
sistema funciona y `/api/agente/mensaje` responde 503 con `detalles.fallback: true`.

## Estructura del backend
```
Backend/
├── package.json          workspaces y scripts (lint, test, seed, dev:todos)
├── eslint.config.js      análisis estático de todo el backend
├── compartido/           librería común: env, conexión por esquema, JWT y roles, cliente entre servicios,
│                         usuarios remotos con caché, app Express base, HttpError, fechas (zona Ecuador)
├── usuarios/             MS1 (Node.js)   src/{models, controllers, middlewares, services, utils, routes.js, seed.js}  test/
├── citas/                MS2 (Node.js)   src/{models, controllers, services, jobs, utils, routes.js, seed.js}  test/
├── notificaciones/       MS3 (Node.js)   src/{models, services, templates, routes.js}  test/
├── reportes/             MS4 (Python)    app/{main.py, auth.py, db.py, metricas.py, servicio.py, config.py}  tests/
├── gateway/              API Gateway     src/{app.js, rutas.js}  test/
├── bd/                   agendamientoCitas.sql: modelo físico de la base (fuente de la estructura)
├── e2e/                  prueba de extremo a extremo (3 servicios + gateway)
└── scripts/              seed.js, dev-todos.js, prueba-humo.js, pruebas/utilidades.js
```
Cada servicio tiene su `Dockerfile` (contexto `Backend/`) y [docker-compose.yml](docker-compose.yml) está en la raíz.

Para proteger una ruta en cualquier servicio:
```js
const { asyncHandler, permitirRoles, HttpError } = require('@citasmed/compartido');
router.get('/x', autenticar, permitirRoles('medico'), asyncHandler(ctrl.x));
throw new HttpError(400, 'mensaje', { campo: 'detalle' });
```

## API por servicio

Todas las rutas se consumen por el gateway (`http://localhost:4000/api/...`).

### MS1 Usuarios (Node.js — puerto 4001)
| Método | Ruta | RF | Descripción |
|--------|------|----|-------------|
| POST | `/api/auth/registro` | RF-001 | Registro de paciente (queda `pendiente`, MS3 envía código de 6 dígitos que expira en 15 min) |
| POST | `/api/auth/registro-medico` | RF-003 | Auto-registro de médico (`multipart/form-data`) con licencia PDF validada por firma binaria `%PDF-` (máx. 5 MB) |
| POST | `/api/auth/verificar` | RF-001 | Activa la cuenta con `{ email, codigo }` |
| POST | `/api/auth/reenviar-codigo` | RF-001 | Genera un código nuevo e invalida el anterior |
| POST | `/api/auth/login` | RF-008 | `{ token, usuario }`; bloqueo temporal de 15 min tras 5 fallos (RN-10) |
| GET | `/api/auth/perfil` | RF-008 | Usuario autenticado |
| POST | `/api/auth/recuperar` | RF-014 | Envía código temporal de 6 dígitos para recuperar contraseña |
| POST | `/api/auth/restablecer` | RF-014 | Valida código y actualiza contraseña (política robusta RNF-03) |
| GET | `/api/admin/medicos?estado` | RF-006 | (admin) Lista solicitudes de médicos y conteos por estado |
| GET | `/api/admin/medicos/:id/licencia` | RF-006 | (admin) Visualización segura del PDF de licencia profesional |
| PATCH | `/api/admin/medicos/:id` | RF-006 | (admin) Aprobar, solicitar subsanación o rechazar definitivamente |
| GET | `/api/admin/usuarios` | RF-013 | (admin) Lista usuarios con citas futuras consultadas a MS2 |
| PATCH | `/api/admin/usuarios/:id/estado` | RF-013 | (admin) Baja lógica (cancela citas futuras vía MS2) o reactivación |
| GET | `/internal/usuarios/:id`, `?ids=`, `/resumen`, `/internal/medicos` | — | (internas) Datos y resúmenes de usuarios para otros servicios |

### MS2 Citas (Node.js — puerto 4002)
| Método | Ruta | RF | Descripción |
|--------|------|----|-------------|
| GET | `/api/medicos` | RF-002 | Médicos activos con horario: `[{ id, nombres, consultorio, direccion, modalidad, diasAtencion }]` |
| GET | `/api/medicos/:id/disponibilidad?desde&hasta` | RF-002 | Turnos libres por día (14 días por defecto) |
| GET / PUT | `/api/calendario` | RF-004 | (médico) Configuración semanal. PUT: 400 con errores por día; 409 si deja citas fuera (`detalles.citas`) |
| GET | `/api/calendario/agenda?desde&hasta` | RF-004 | (médico) Bloques `libre / reservado / ocupado` con la cita |
| POST | `/api/citas/reservas` | RF-015 | (paciente) `{ medicoId, inicio }` aparta el turno 5 min. 409 si otro lo apartó |
| DELETE | `/api/citas/reservas/:id` | RF-015 | (paciente) Libera la reserva |
| POST | `/api/citas` | RF-002 | (paciente) `{ reservaId, motivo, telefonoContacto, modalidad }`. 410 si la reserva expiró |
| GET | `/api/citas/mias?estado&desde=hoy` | — | Citas del paciente o del médico |
| PATCH | `/api/citas/:id/cancelar` | RF-009 | (paciente / médico) Cancela cita agendada (valida `horasMinimasAntelacion` para paciente, RN-07) y avisa a MS3 |
| PATCH | `/api/citas/:id/asistencia` | RF-005 | (médico) Marca `atendida` o `inasistencia` con observaciones en citas de hoy ya iniciadas (RN-09) |
| GET | `/api/agente` | RF-011 | (paciente) `{ activo, mensaje, horasMinimasAntelacion }`; inicia una conversación nueva |
| POST | `/api/agente/mensaje` | RF-011 | (paciente) `{ mensaje, historial }` → `{ respuesta, citasReagendadas, conversacionId }` |
| GET / PUT | `/api/admin/agente` | RF-012 | (admin) Consulta y actualización de parámetros del agente IA |
| GET / POST | `/internal/citas/conteo-agendadas`, `/cancelar-por-baja` | RF-013 | (internas, MS1) Conteo y cancelación automática por baja de cuenta |

Flujo de agendamiento en el frontend: elegir médico → disponibilidad → `POST reservas` (cuenta regresiva con
`segundosRestantes`) → formulario → `POST /api/citas`. Si el usuario sale del formulario, `DELETE reservas/:id`.

### MS3 Notificaciones (Node.js — puerto 4003)
| Método | Ruta | RF | Descripción |
|--------|------|----|-------------|
| GET | `/api/notificaciones?estado&tipo&citaId&limite` | RF-010 | (admin) Bitácora de correos y resumen de las últimas 24 h |
| POST | `/internal/correos/{activacion,recuperacion,solicitud-medico,estado-cuenta}` | RF-001/006/013/014 | (internas, MS1) Envío de correos de cuentas y códigos |
| POST | `/internal/citas` | RF-009/010 | (interna, MS2) `{ tipo, cita, paciente, medico, extra: { anterior } }` → 202 |

### MS4 Reportes (Python + FastAPI — puerto 4004)
| Método | Ruta | RF | Descripción |
|--------|------|----|-------------|
| GET | `/api/reportes/resumen?desde&hasta&dias` | RF-007 | (admin / médico) Indicadores KPI, serie diaria, desglose por modalidad y detalle de citas |
| GET | `/api/reportes/exportar?formato=pdf\|csv&desde&hasta` | RF-007 | (admin / médico) Descarga del reporte en PDF (ReportLab) o CSV (UTF-8 Excel) |

### Gateway (puerto 4000)
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/health` | `{ estado: ok/degradado, servicios: [...] }`; 503 si algún servicio falla |

## Avance por requisito
| RF | Descripción | Servicio | Estado |
|----|-------------|----------|--------|
| RF-001 | Registro de paciente y verificación por correo | MS1 + MS3 | Hecho |
| RF-002 | Agendar cita | MS2 | Hecho |
| RF-003 | Auto-registro de médico (con licencia PDF validada `%PDF-`) | MS1 | Hecho |
| RF-004 | Calendario laboral del médico | MS2 | Hecho |
| RF-005 | Registrar asistencia (Atendida / Inasistencia) | MS2 | Hecho |
| RF-006 | Aprobación, subsanación y rechazo de médicos con visor PDF | MS1 + MS3 | Hecho |
| RF-007 | Reportes estadísticos y exportación PDF/CSV (Admin y Médico) | MS4 (Python/FastAPI) | Hecho |
| RF-008 | Autenticación e inicio de sesión (JWT + roles + bloqueo RN-10) | MS1 | Hecho |
| RF-009 | Cancelar cita (paciente y médico) con antelación mínima (RN-07) | MS2 + MS3 | Hecho |
| RF-010 | Notificaciones y recordatorio 24 h | MS3 (+ job en MS2) | Hecho |
| RF-011 | Re-agendar con agente de IA | MS2 | Hecho |
| RF-012 | Parámetros del agente de IA | MS2 | Hecho |
| RF-013 | Baja lógica de cuentas con cancelación automática de citas futuras | MS1 + MS2 + MS3 | Hecho |
| RF-014 | Recuperación de contraseña por código temporal | MS1 + MS3 | Hecho |
| RF-015 | Bloqueo preventivo de turnos | MS2 | Hecho |

## Pruebas y análisis estático

```bash
cd Backend
npm run lint          # ESLint de todo el backend
npm test              # node --test: encuentra las pruebas de todos los servicios
npm run test:cov      # con cobertura
```

| Tipo | Archivos | Qué cubre |
|---|---|---|
| Unitarias | `compartido/test`, `usuarios/test/validaciones.test.js`, `citas/test`, `notificaciones/test`, `gateway/test` | JWT, roles, token entre servicios, cliente HTTP y caché, fechas, reglas del calendario, historial del agente, plantillas de correo, tabla de rutas del gateway |
| Integración MS1 | `usuarios/test/integracion.test.js` | Registro → verificación con el código que recibe un MS3 simulado → login → perfil → rutas internas con y sin token → baja |
| Extremo a extremo | `e2e/sistema.test.js` | Los 3 servicios reales y el gateway: activación por correo, médicos y disponibilidad, reserva simultánea (solo uno gana), cita, bitácora de MS3, agenda del médico, reprogramación con historial y revocación de sesiones |
| Humo | `scripts/prueba-humo.js` | Contra el sistema en ejecución (local, Docker o CI) |

Las pruebas de integración y de extremo a extremo necesitan un PostgreSQL de pruebas (nunca Supabase). Sin
`PRUEBAS_DATABASE_URL` se omiten:
```bash
docker compose --profile pruebas up -d postgres-pruebas
cd Backend
PRUEBAS_DATABASE_URL=postgres://citasmed:solo_pruebas_locales@127.0.0.1:5433/citasmed_pruebas npm test
```

## Integración y entrega continua (CI/CD)

**CI** (`.github/workflows/ci.yml`): se ejecuta en cada push a `Desarrollo`, `Pruebas` y `master`, y en cada pull request
hacia `Pruebas` y `master`.

| Job | Qué valida |
|---|---|
| `validar-backend` | ESLint, pruebas unitarias de todos los servicios Node.js y cobertura (artefacto `cobertura-backend`) |
| `validar-reportes` | Ruff (lint) y pytest del microservicio MS4 Reportes en Python + FastAPI |
| `validar-frontend` | ESLint y build de Vite (artefacto `frontend-dist`) |
| `imagenes-docker` | Construye la imagen de cada servicio (4 Node.js + 1 Python) |
| `integracion-postgres` | PostgreSQL 17 efímero: carga el script SQL, `npm run seed`, pruebas de integración de MS1 y de extremo a extremo, arranca los 5 procesos (incluyendo MS4 Python) y ejecuta la prueba de humo por el gateway. Nunca usa Supabase |

**CD** (`.github/workflows/release.yml`): al subir un tag `vX.Y.Z` creado sobre `master`, repite el CI completo y publica
un GitHub Release con `citasmed-frontend-vX.Y.Z.zip`, `citasmed-backend-vX.Y.Z.tar.gz` (servicios, gateway, código común
scripts y script SQL), `citasmed-despliegue-vX.Y.Z.tar.gz` (`docker-compose.yml` y `bd/`) y sus sumas SHA-256.

Flujo: `Desarrollo` → PR a `Pruebas` → PR a `master` → tag de versión:
```bash
git checkout master && git pull
git tag -a v0.2.0 -m "Descripción de la versión"
git push origin v0.2.0
```
Para que el frontend publicado apunte a la API real, define la variable de repositorio `VITE_API_URL`
(Settings → Secrets and variables → Actions → Variables).

## Flujo de trabajo con Git
- Trabajar en la rama `Desarrollo` (o en ramas `feature/<rf>` que salen de ella).
- Mensajes de commit descriptivos, por ejemplo `feat(RF-009): cancelación de citas`.
- No subir el archivo `Backend/.env` (está en `.gitignore`).
