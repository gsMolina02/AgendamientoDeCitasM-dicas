// Datos iniciales: administrador, médico demo y configuración del agente. npm run seed
const { sequelize, Usuario, PerfilMedico, HorarioMedico, ConfigAgente } = require('../models');
const { hashPassword } = require('../services/auth.service');

async function main() {
  await sequelize.sync({ alter: true });
  const email = (process.env.ADMIN_EMAIL || 'admin@citasmed.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin#2026';

  const [admin, creado] = await Usuario.findOrCreate({
    where: { email },
    defaults: {
      nombres: 'Administrador',
      fechaNacimiento: '1990-01-01',
      direccion: 'Sistema',
      cedula: '0000000000',
      telefono: '0000000000',
      passwordHash: await hashPassword(password),
      rol: 'admin',
      estado: 'activa',
    },
  });
  if (!creado) {
    // Mantiene la contraseña del administrador sincronizada con el .env.
    await admin.update({ passwordHash: await hashPassword(password), estado: 'activa' });
  }
  console.log(`${creado ? 'Administrador creado' : 'Administrador actualizado'}: ${admin.email}`);

  await medicoDemo();
  await ConfigAgente.obtener();
  console.log('Configuración del agente lista');
  await sequelize.close();
}

// Médico de prueba con calendario L-V 08:00-16:00, turnos de 30 min y almuerzo 12:00-13:00.
async function medicoDemo() {
  const password = process.env.MEDICO_DEMO_PASSWORD || 'Medico#2026';
  const [medico, creado] = await Usuario.findOrCreate({
    where: { email: 'medico@citasmed.local' },
    defaults: {
      nombres: 'Dra. Andrea Salazar',
      fechaNacimiento: '1985-04-12',
      direccion: 'Guayaquil',
      cedula: '0926687856',
      telefono: '0991234567',
      passwordHash: await hashPassword(password),
      rol: 'medico',
      estado: 'activa',
    },
  });
  await PerfilMedico.findOrCreate({
    where: { usuarioId: medico.id },
    defaults: {
      nombreConsultorio: 'Consultorio Salazar - Medicina General',
      direccionConsultorio: 'Av. 9 de Octubre 1200, Guayaquil',
      modalidad: 'mixta',
    },
  });
  if (!(await HorarioMedico.count({ where: { medicoId: medico.id } }))) {
    await HorarioMedico.bulkCreate(
      [1, 2, 3, 4, 5].map((diaSemana) => ({
        medicoId: medico.id,
        diaSemana,
        horaInicio: '08:00',
        horaFin: '16:00',
        duracionMin: 30,
        descansoMin: 0,
        almuerzoInicio: '12:00',
        almuerzoFin: '13:00',
        modalidad: 'mixta',
      }))
    );
  }
  console.log(`${creado ? 'Médico demo creado' : 'Médico demo existente'}: ${medico.email}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
