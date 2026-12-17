/*==============================================================*/
/* CitasMed - Modelo físico para PostgreSQL (Supabase)          */
/* Corrige el modelo original generado para MySQL 5.0           */
/*                                                              */
/* Un esquema por microservicio. Ningún servicio lee las tablas */
/* de otro: entre servicios se guarda solo el id (sin llave     */
/* foránea) y los datos se piden por HTTP. Esas columnas están  */
/* marcadas con "ref. lógica".                                  */
/*                                                              */
/*   usuarios        -> MS1 Usuarios                            */
/*   citas           -> MS2 Citas                               */
/*   notificaciones  -> MS3 Notificaciones                      */
/*                                                              */
/* Este script es la fuente de la estructura. Con DB_SYNC=true  */
/* los servicios crean con Sequelize las tablas que falten      */
/* (mismas columnas e índices), pero nunca modifican tablas     */
/* existentes: los cambios se hacen aquí.                       */
/*==============================================================*/

drop schema if exists notificaciones cascade;
drop schema if exists citas cascade;
drop schema if exists usuarios cascade;

create schema usuarios;
create schema citas;
create schema notificaciones;

/*==============================================================*/
/* ESQUEMA usuarios (MS1)                                       */
/*==============================================================*/

/* Datos personales. Una persona tiene una sola cuenta de usuario. */
create table usuarios.persona
(
   persona_id              serial primary key,
   nombres_completos       varchar(150) not null,
   fecha_nacimiento        date not null,
   cedula                  varchar(10) not null,
   telefono                varchar(15) not null,
   direccion               varchar(255) not null
);
create unique index persona_cedula_unica on usuarios.persona (cedula);

/* Roles del sistema: paciente, medico, admin. */
create table usuarios.rol
(
   rol_id                  serial primary key,
   nombre                  varchar(30) not null,
   descripcion             varchar(255)
);
create unique index rol_nombre_unico on usuarios.rol (nombre);

/* Cuenta de acceso. estado:
     pendiente  = paciente sin verificar el correo / médico sin aprobar (RF-001, RF-003)
     activa     = puede iniciar sesión (RF-008)
     inactiva   = dada de baja por el administrador (RF-013)
     rechazada  = solicitud de médico rechazada (RF-006) */
create table usuarios.usuario
(
   usuario_id              serial primary key,
   persona_id              integer not null references usuarios.persona (persona_id) on update cascade,
   correo                  varchar(150) not null,
   contrasena_hash         varchar(100) not null,
   estado                  varchar(15) not null default 'pendiente',
   fecha_registro          date not null default current_date,
   foto_perfil             varchar(255),
   motivo_baja             varchar(255),
   fecha_baja              date,
   dado_de_baja_por        integer,
   constraint usuario_estado_valido check (estado in ('pendiente', 'activa', 'inactiva', 'rechazada'))
);
create unique index usuario_correo_unico on usuarios.usuario (correo);
create unique index usuario_persona_unica on usuarios.usuario (persona_id);

/* Relación N:M usuario - rol. */
create table usuarios.poseer
(
   usuario_id              integer not null references usuarios.usuario (usuario_id) on update cascade on delete cascade,
   rol_id                  integer not null references usuarios.rol (rol_id) on update cascade on delete cascade,
   primary key (usuario_id, rol_id)
);

/* Código de activación por correo (RF-001). Se guarda el hash SHA-256, nunca el código. */
create table usuarios.token_verificacion
(
   token_verificacion_id   serial primary key,
   usuario_id              integer not null references usuarios.usuario (usuario_id) on update cascade on delete cascade,
   codigo_hash             varchar(64) not null,
   fecha_expiracion        timestamptz not null,
   usado                   boolean not null default false,
   fecha_creacion          timestamptz not null default now()
);
create index token_verificacion_usuario on usuarios.token_verificacion (usuario_id);

/* Subtipos de usuario: comparten la llave primaria con usuario (paciente_id = usuario_id). */
create table usuarios.paciente
(
   paciente_id             integer primary key references usuarios.usuario (usuario_id) on update cascade on delete cascade
);

create table usuarios.administrador
(
   administrador_id        integer primary key references usuarios.usuario (usuario_id) on update cascade on delete cascade
);

/* Perfil profesional del médico (RF-003) y su revisión por el administrador (RF-006). */
create table usuarios.medico
(
   medico_id               integer primary key references usuarios.usuario (usuario_id) on update cascade on delete cascade,
   nombre_consultorio      varchar(150) not null,
   direccion_consultorio   varchar(255) not null,
   modalidad_atencion      varchar(15) not null default 'presencial',
   licencia_profesional    varchar(255),
   estado_solicitud        varchar(15) not null default 'pendiente',
   fecha_revision          timestamptz,
   observacion_revision    varchar(255),
   revisado_por            integer references usuarios.administrador (administrador_id) on update cascade on delete set null,
   constraint medico_modalidad_valida check (modalidad_atencion in ('presencial', 'virtual', 'mixta')),
   constraint medico_solicitud_valida check (estado_solicitud in ('pendiente', 'aprobada', 'rechazada'))
);

alter table usuarios.usuario add constraint usuario_dado_de_baja_por_fk
   foreign key (dado_de_baja_por) references usuarios.administrador (administrador_id) on update cascade on delete set null;

/*==============================================================*/
/* ESQUEMA citas (MS2)                                          */
/*==============================================================*/

/* Jornada de un médico para un día de la semana (RF-004). 0 = domingo ... 6 = sábado.
   Los turnos se generan a partir de estas filas. */
create table citas.horario_laboral
(
   horario_id              serial primary key,
   medico_id               integer not null,               -- ref. lógica usuarios.medico
   dia_semana              smallint not null,
   inicio_jornada          time not null,
   fin_jornada             time not null,
   duracion_consulta       smallint not null,              -- minutos
   intervalo_descanso      smallint not null default 0,    -- minutos entre consultas
   modalidad               varchar(15) not null,
   inicio_almuerzo         time,
   fin_almuerzo            time,
   constraint horario_dia_valido check (dia_semana between 0 and 6),
   constraint horario_jornada_valida check (fin_jornada > inicio_jornada),
   constraint horario_modalidad_valida check (modalidad in ('presencial', 'virtual', 'mixta'))
);
create unique index horario_dia_unico on citas.horario_laboral (medico_id, dia_semana);

/* Bloqueo temporal de un turno mientras el paciente completa la reserva (RF-002, RF-015).
   Se borra al confirmar la cita o cuando vence. */
create table citas.bloque_horario
(
   bloque_horario_id       uuid primary key,
   medico_id               integer not null,               -- ref. lógica usuarios.medico
   paciente_id             integer not null,               -- ref. lógica usuarios.paciente
   hora_inicio             timestamptz not null,
   hora_fin                timestamptz not null,
   bloqueado_hasta         timestamptz not null
);
create unique index reservas_turno_unico on citas.bloque_horario (medico_id, hora_inicio);
create index bloque_horario_vencimiento on citas.bloque_horario (bloqueado_hasta);

/* Cita médica. estado: agendada, cancelada, atendida, inasistencia. */
create table citas.cita
(
   cita_id                 serial primary key,
   paciente_id             integer not null,               -- ref. lógica usuarios.paciente
   medico_id               integer not null,               -- ref. lógica usuarios.medico
   fecha_hora_inicio       timestamptz not null,
   fecha_hora_fin          timestamptz not null,
   motivo_consulta         varchar(500) not null,
   telefono_contacto       varchar(15) not null,
   modalidad               varchar(15) not null,
   direccion               varchar(255),                   -- si es presencial
   enlace_videollamada     varchar(255),                   -- si es virtual
   observaciones           text,                           -- RF-005
   estado                  varchar(15) not null default 'agendada',
   fecha_creacion          timestamptz not null default now(),
   fecha_programacion      timestamptz not null default now(), -- última vez que se fijó la fecha (recordatorio RF-010)
   recordatorio_enviado    boolean not null default false,
   constraint cita_modalidad_valida check (modalidad in ('presencial', 'virtual')),
   constraint cita_estado_valido check (estado in ('agendada', 'cancelada', 'atendida', 'inasistencia')),
   constraint cita_horario_valido check (fecha_hora_fin > fecha_hora_inicio)
);
/* Dos citas activas nunca ocupan el mismo turno; las canceladas no cuentan. */
create unique index citas_turno_unico on citas.cita (medico_id, fecha_hora_inicio) where estado = 'agendada';
create index cita_paciente on citas.cita (paciente_id, fecha_hora_inicio);

/* Detalle de la cancelación (RF-009). Una cita se cancela una sola vez. */
create table citas.cita_cancelada
(
   cita_cancelada_id       serial primary key,
   cita_id                 integer not null references citas.cita (cita_id) on update cascade on delete cascade,
   motivo                  varchar(500) not null,
   cancelada_por           varchar(15) not null,
   fecha_cancelacion       timestamptz not null default now(),
   constraint cita_cancelada_por_valido check (cancelada_por in ('paciente', 'medico'))
);
create unique index cita_cancelada_unica on citas.cita_cancelada (cita_id);

/* Configuración del agente conversacional (RF-011, RF-012). Una sola fila (id = 1). */
create table citas.agente_ia
(
   agente_ia_id            integer primary key default 1,
   nombre                  varchar(100) not null default 'Asistente CitasMed',
   activo                  boolean not null default true,
   horas_minimas_antelacion smallint not null default 24,
   opciones_propuestas     smallint not null default 3,
   dias_busqueda           smallint not null default 14,
   mensaje_bienvenida      text not null default 'Hola, soy el asistente de CitasMed. ¿Para qué fecha le gustaría mover su cita?',
   retroalimentacion       text,
   constraint agente_antelacion_valida check (horas_minimas_antelacion between 1 and 168),
   constraint agente_opciones_validas check (opciones_propuestas between 2 and 3),
   constraint agente_dias_validos check (dias_busqueda between 1 and 60)
);

/* Conversación de un paciente con el agente (RF-011). */
create table citas.conversacion_agente_ia
(
   conversacion_agente_ia_id serial primary key,
   paciente_id             integer not null,               -- ref. lógica usuarios.paciente
   agente_ia_id            integer not null references citas.agente_ia (agente_ia_id) on update cascade on delete restrict,
   cita_id                 integer references citas.cita (cita_id) on update cascade on delete set null,
   estado                  varchar(15) not null default 'abierta',
   fecha_inicio            timestamptz not null default now(),
   fecha_fin               timestamptz,
   constraint conversacion_estado_valido check (estado in ('abierta', 'cerrada'))
);
create index conversacion_paciente on citas.conversacion_agente_ia (paciente_id, estado);

create table citas.mensaje_agente_ia
(
   mensaje_agente_ia_id    serial primary key,
   conversacion_agente_ia_id integer not null references citas.conversacion_agente_ia (conversacion_agente_ia_id) on update cascade on delete cascade,
   emisor                  varchar(15) not null,
   contenido               text not null,
   fecha_hora              timestamptz not null default now(),
   constraint mensaje_emisor_valido check (emisor in ('paciente', 'asistente'))
);
create index mensaje_conversacion on citas.mensaje_agente_ia (conversacion_agente_ia_id);

/* Historial de reprogramaciones (RF-011, RF-015). conversacion_id vacío = desde la interfaz. */
create table citas.reagendamiento
(
   reagendamiento_id       serial primary key,
   cita_id                 integer not null references citas.cita (cita_id) on update cascade on delete cascade,
   conversacion_agente_ia_id integer references citas.conversacion_agente_ia (conversacion_agente_ia_id) on update cascade on delete set null,
   inicio_anterior         timestamptz not null,
   inicio_nuevo            timestamptz not null,
   fecha_solicitud         timestamptz not null default now(),
   estado                  varchar(15) not null default 'aplicado',
   motivo                  varchar(255),
   constraint reagendamiento_estado_valido check (estado in ('aplicado', 'rechazado'))
);
create index reagendamiento_cita on citas.reagendamiento (cita_id);

/*==============================================================*/
/* ESQUEMA notificaciones (MS3)                                 */
/*==============================================================*/

/* Bitácora de cada correo enviado (RF-010). */
create table notificaciones.notificacion
(
   notificacion_id         serial primary key,
   usuario_id              integer,                        -- ref. lógica usuarios.usuario
   cita_id                 integer,                        -- ref. lógica citas.cita
   tipo_evento             varchar(20) not null,
   destinatario            varchar(150) not null,
   asunto                  varchar(200) not null,
   estado_envio            varchar(15) not null default 'pendiente',
   intentos                smallint not null default 0,
   error                   text,
   fecha_creacion          timestamptz not null default now(),
   fecha_envio             timestamptz,
   constraint notificacion_tipo_valido check (tipo_evento in ('activacion', 'recuperacion', 'solicitud_medico', 'estado_cuenta', 'confirmacion', 'cancelacion', 'reagendamiento', 'recordatorio')),
   constraint notificacion_estado_valido check (estado_envio in ('pendiente', 'enviado', 'fallido'))
);
create index notificacion_cita on notificaciones.notificacion (cita_id);
create index notificacion_fecha on notificaciones.notificacion (fecha_creacion);

/*==============================================================*/
/* Datos iniciales                                              */
/*==============================================================*/

insert into usuarios.rol (nombre, descripcion) values
   ('paciente', 'Paciente que agenda y gestiona sus citas'),
   ('medico', 'Médico que atiende citas en su consultorio'),
   ('admin', 'Administrador del sistema');

insert into citas.agente_ia (agente_ia_id) values (1);
