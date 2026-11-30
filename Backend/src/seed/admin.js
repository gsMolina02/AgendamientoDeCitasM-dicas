// Crea el administrador inicial: npm run seed
const { sequelize, Usuario } = require('../models');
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
  await sequelize.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
