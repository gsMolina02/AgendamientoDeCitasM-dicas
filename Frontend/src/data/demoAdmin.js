// Datos de ejemplo para maquetar el panel de administración.
// TODO: reemplazar por llamadas a la API cuando existan los endpoints /api/admin/*.

export const solicitudesMedicos = [
  {
    id: 101,
    nombres: 'Carlos Andrés Villacís Mora',
    cedula: '1712345678',
    email: 'cvillacis@correo.com',
    telefono: '0987654321',
    consultorio: 'Consultorio Médico Villacís',
    direccion: 'Av. Amazonas N34-120, Quito',
    modalidad: 'Mixta',
    licencia: 'licencia_villacis.pdf',
    fechaSolicitud: '2026-11-28',
  },
  {
    id: 102,
    nombres: 'María Fernanda Cedeño López',
    cedula: '0923456781',
    email: 'mfcedeno@correo.com',
    telefono: '0991122334',
    consultorio: 'Centro Médico Cedeño',
    direccion: 'Cdla. Kennedy Norte, Guayaquil',
    modalidad: 'Presencial',
    licencia: 'licencia_cedeno.pdf',
    fechaSolicitud: '2026-11-29',
  },
  {
    id: 103,
    nombres: 'Jorge Luis Paredes Ruiz',
    cedula: '0102345679',
    email: 'jparedes@correo.com',
    telefono: '0975566778',
    consultorio: 'Telemedicina Paredes',
    direccion: 'Calle Larga 5-40, Cuenca',
    modalidad: 'Virtual',
    licencia: 'licencia_paredes.jpg',
    fechaSolicitud: '2026-11-30',
  },
];

export const usuarios = [
  { id: 2, nombres: 'Ana Lucía Pérez Gómez', email: 'ana.perez@correo.com', rol: 'paciente', estado: 'activa', citasAgendadas: 1, registro: '2026-10-02' },
  { id: 3, nombres: 'Luis Miguel Torres', email: 'lmtorres@correo.com', rol: 'paciente', estado: 'activa', citasAgendadas: 0, registro: '2026-10-15' },
  { id: 4, nombres: 'Dra. Patricia Benítez', email: 'pbenitez@correo.com', rol: 'medico', estado: 'activa', citasAgendadas: 6, registro: '2026-09-20' },
  { id: 5, nombres: 'Dr. Roberto Salazar', email: 'rsalazar@correo.com', rol: 'medico', estado: 'activa', citasAgendadas: 0, registro: '2026-09-22' },
  { id: 6, nombres: 'Gabriela Ortiz Vera', email: 'gortiz@correo.com', rol: 'paciente', estado: 'pendiente', citasAgendadas: 0, registro: '2026-11-29' },
  { id: 7, nombres: 'Daniel Castro Mena', email: 'dcastro@correo.com', rol: 'paciente', estado: 'inactiva', citasAgendadas: 0, registro: '2026-08-11' },
  { id: 8, nombres: 'Sofía Herrera Paz', email: 'sherrera@correo.com', rol: 'paciente', estado: 'activa', citasAgendadas: 2, registro: '2026-11-05' },
];

export const resumen = {
  citasHoy: 14,
  citasSemana: 63,
  atendidas: 48,
  inasistencias: 5,
  canceladas: 7,
};

// Variación respecto a la semana anterior (para las tarjetas del inicio).
export const variaciones = {
  pacientes: '+12%',
  medicos: '+1',
  citasHoy: '+3',
};

export const actividadReciente = [
  { hora: '15:10', tipo: 'solicitud', actor: 'Jorge Luis Paredes Ruiz', texto: 'envió una solicitud de registro como médico' },
  { hora: '14:42', tipo: 'cita', actor: 'Ana Lucía Pérez', texto: 'agendó una cita con Dra. Patricia Benítez' },
  { hora: '13:05', tipo: 'agente', actor: 'Sofía Herrera', texto: 're-agendó su cita mediante el asistente virtual' },
  { hora: '11:30', tipo: 'cancelacion', actor: 'Luis Miguel Torres', texto: 'canceló su cita del 2 de diciembre' },
  { hora: '09:15', tipo: 'registro', actor: 'Gabriela Ortiz Vera', texto: 'creó una cuenta (pendiente de verificación)' },
];

export const configAgente = {
  horasMinimasAntelacion: 24,
  opcionesPropuestas: 3,
  diasBusqueda: 14,
  mensajeBienvenida: 'Hola, soy el asistente de CitasMed. ¿Para qué fecha te gustaría mover tu cita?',
  activo: true,
};
