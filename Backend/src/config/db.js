const { Sequelize } = require('sequelize');
const env = require('./env');

const esPostgres = env.databaseUrl.startsWith('postgres');

// Supabase exige conexión SSL.
const sequelize = new Sequelize(env.databaseUrl, {
  logging: false,
  dialectOptions: esPostgres ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  pool: { max: 10, min: 0, idle: 10000 },
});

module.exports = sequelize;
