const { Sequelize } = require('sequelize');
const { env } = require('./env');

/**
 * Conexión a la base de datos de un microservicio. Cada servicio usa su propio esquema de PostgreSQL
 * (usuarios, citas, notificaciones): ninguno lee las tablas de otro, solo se comunican por HTTP.
 * Las tablas siguen el modelo de bd/agendamientoCitas.sql.
 */
function crearConexion(esquema) {
  // Supabase exige conexión SSL. DB_SSL=false solo para el PostgreSQL local o el de CI, que no usan SSL.
  const usarSsl = process.env.DB_SSL !== 'false';

  const sequelize = new Sequelize(env.databaseUrl, {
    logging: false,
    dialectOptions: usarSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
    // El pooler de sesión de Supabase admite pocos clientes: tres servicios comparten ese límite.
    pool: { max: Number(process.env.DB_POOL_MAX) || 3, min: 0, idle: 10000 },
    define: { schema: esquema, timestamps: false },
  });

  sequelize.esquema = esquema;
  const restricciones = [];

  /**
   * Registra una restricción que Sequelize no crea por su cuenta (CHECK, o una llave foránea que
   * cerraría un ciclo entre tablas). Se agregan después de sincronizar, solo si todavía no existen.
   */
  sequelize.agregarRestriccion = (tabla, nombre, definicion) => restricciones.push({ tabla, nombre, definicion });
  sequelize.agregarCheck = (tabla, nombre, expresion) => sequelize.agregarRestriccion(tabla, nombre, `CHECK (${expresion})`);

  /**
   * Crea el esquema y las tablas que falten, y aplica las restricciones extra. Nunca modifica
   * tablas existentes: sync({ alter }) de Sequelize duplica las llaves foráneas de tablas en
   * esquemas propios en cada arranque. Los cambios de estructura van en el script SQL.
   */
  sequelize.prepararEsquema = async () => {
    await sequelize.query(`CREATE SCHEMA IF NOT EXISTS "${esquema}"`);
    await sequelize.sync();
    for (const { tabla, nombre, definicion } of restricciones) {
      await sequelize.query(`
        DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = '${nombre}' AND connamespace = '${esquema}'::regnamespace
          ) THEN
            ALTER TABLE "${esquema}"."${tabla}" ADD CONSTRAINT "${nombre}" ${definicion};
          END IF;
        END $$;`);
    }
  };

  return sequelize;
}

// 'estado' + ['a', 'b'] -> "estado IN ('a', 'b')"
const valoresPermitidos = (columna, valores) => `${columna} IN (${valores.map((v) => `'${v}'`).join(', ')})`;

module.exports = { crearConexion, valoresPermitidos };
