// Datos iniciales de MS1: roles, administrador y médico demo.
const { sequelize, Persona, Usuario, Rol, Poseer, Administrador, Medico } = require('./models');
const { hashPassword } = require('./services/auth.service');

// Crea (o actualiza la contraseña de) una cuenta activa con su persona y su rol.
async function cuenta({ correo, password, rol, persona }) {
  const contrasenaHash = await hashPassword(password);
  return sequelize.transaction(async (transaction) => {
    let usuario = await Usuario.findOne({ where: { correo }, transaction });
    const creado = !usuario;
    if (creado) {
      const [p] = await Persona.findOrCreate({ where: { cedula: persona.cedula }, defaults: persona, transaction });
      usuario = await Usuario.create({ personaId: p.id, correo, contrasenaHash, estado: 'activa' }, { transaction });
    } else {
      // Mantiene la contraseña sincronizada con el .env.
      await usuario.update({ contrasenaHash, estado: 'activa' }, { transaction });
    }
    const r = await Rol.porNombre(rol, transaction);
    await Poseer.findOrCreate({ where: { usuarioId: usuario.id, rolId: r.id }, transaction });
    return { usuario, creado };
  });
}

async function sembrarUsuarios({ preparar = true } = {}) {
  if (preparar) await sequelize.prepararEsquema();
  await Rol.asegurar();

  const admin = await cuenta({
    correo: (process.env.ADMIN_EMAIL || 'admin@citasmed.local').toLowerCase(),
    password: process.env.ADMIN_PASSWORD || 'Admin#2026',
    rol: 'admin',
    persona: { nombresCompletos: 'Administrador', fechaNacimiento: '1990-01-01', cedula: '0000000000', telefono: '0000000000', direccion: 'Sistema' },
  });
  await Administrador.findOrCreate({ where: { id: admin.usuario.id } });
  console.log(`[usuarios] ${admin.creado ? 'Administrador creado' : 'Administrador actualizado'}: ${admin.usuario.correo}`);

  const medico = await cuenta({
    correo: 'medico@citasmed.local',
    password: process.env.MEDICO_DEMO_PASSWORD || 'Medico#2026',
    rol: 'medico',
    persona: {
      nombresCompletos: 'Dra. Andrea Salazar',
      fechaNacimiento: '1985-04-12',
      cedula: '0926687856',
      telefono: '0991234567',
      direccion: 'Guayaquil',
    },
  });
  await Medico.findOrCreate({
    where: { id: medico.usuario.id },
    defaults: {
      nombreConsultorio: 'Consultorio Salazar - Medicina General',
      direccionConsultorio: 'Av. 9 de Octubre 1200, Guayaquil',
      modalidadAtencion: 'mixta',
      estadoSolicitud: 'aprobada',
      fechaRevision: new Date(),
      revisadoPor: admin.usuario.id,
    },
  });
  console.log(`[usuarios] ${medico.creado ? 'Médico demo creado' : 'Médico demo existente'}: ${medico.usuario.correo}`);

  return { medicoDemoId: medico.usuario.id };
}

module.exports = { sembrarUsuarios };
