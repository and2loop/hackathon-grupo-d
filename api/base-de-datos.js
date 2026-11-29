import { DatabaseSync } from 'node:sqlite';

/** @param {string} ruta Fichero de SQLite o ":memory:" para pruebas. */
export function abrirBaseDeDatos(ruta) {
  const db = new DatabaseSync(ruta);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS cuentas (
        student_id TEXT PRIMARY KEY NOT NULL,
        usuario TEXT NOT NULL UNIQUE,
        nombre TEXT NOT NULL,
        sal BLOB NOT NULL,
        hash BLOB NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS sesiones (
        token_hash TEXT PRIMARY KEY NOT NULL,
        student_id TEXT NOT NULL REFERENCES cuentas(student_id),
        expira INTEGER NOT NULL
      ) STRICT;

      CREATE INDEX IF NOT EXISTS sesiones_expira ON sesiones(expira);

      CREATE TABLE IF NOT EXISTS progreso (
        student_id TEXT NOT NULL REFERENCES cuentas(student_id),
        course_id TEXT NOT NULL,
        datos TEXT NOT NULL CHECK (json_valid(datos)),
        PRIMARY KEY (student_id, course_id)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS perfil (
        student_id TEXT PRIMARY KEY NOT NULL REFERENCES cuentas(student_id),
        datos TEXT NOT NULL CHECK (json_valid(datos))
      ) STRICT;
    `);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

/**
 * @template T
 * @param {DatabaseSync} db
 * @param {() => T} ejecutar Operación síncrona.
 * @returns {T}
 */
export function enTransaccion(db, ejecutar) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const resultado = ejecutar();
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
