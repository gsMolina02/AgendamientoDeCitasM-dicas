const { Sequelize } = require('sequelize');
const env = require('./env');

const esPostgres = env.databaseUrl.startsWith('postgres');
// Supabase exige conexión SSL. DB_SSL=false solo para el PostgreSQL local o el de CI, que no usan SSL.
const usarSsl = esPostgres && process.env.DB_SSL !== 'false';

const sequelize = new Sequelize(env.databaseUrl, {
  logging: false,
  dialectOptions: usarSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  pool: { max: 10, min: 0, idle: 10000 },
});

module.exports = sequelize;
