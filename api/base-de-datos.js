import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { migrarCertificados } from './migracion-certificados.js';

/** @type {WeakSet<DatabaseSync>} */
const transaccionesActivas = new WeakSet();

export function abrirBaseDeDatosApi() {
  const ruta = process.env.API_DATABASE ?? fileURLToPath(new URL('./datos/academia.sqlite', import.meta.url));
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 });
  return abrirBaseDeDatos(ruta);
}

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

      CREATE TABLE IF NOT EXISTS intentos (
        orden INTEGER PRIMARY KEY,
        id TEXT NOT NULL UNIQUE,
        student_id TEXT NOT NULL REFERENCES cuentas(student_id),
        kind TEXT NOT NULL CHECK (kind IN ('lesson', 'review')),
        lessonId TEXT,
        entry TEXT,
        createdAt TEXT NOT NULL,
        correctAnswers INTEGER NOT NULL,
        evaluatedAnswers INTEGER NOT NULL,
        answers TEXT NOT NULL CHECK (json_valid(answers))
      ) STRICT;

      CREATE INDEX IF NOT EXISTS intentos_historial ON intentos(student_id, createdAt DESC, orden DESC);

      CREATE TABLE IF NOT EXISTS recuentos (
        dia TEXT NOT NULL,
        lessonId TEXT NOT NULL,
        segmentId TEXT NOT NULL,
        tipo TEXT NOT NULL,
        cuenta INTEGER NOT NULL CHECK (cuenta > 0),
        PRIMARY KEY (dia, lessonId, segmentId, tipo)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS tutor_mensajes (
        student_id TEXT NOT NULL REFERENCES cuentas(student_id),
        dia TEXT NOT NULL,
        cuenta INTEGER NOT NULL CHECK (cuenta > 0),
        PRIMARY KEY (student_id, dia)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS lotes_eventos (
        id TEXT PRIMARY KEY NOT NULL,
        guardados INTEGER NOT NULL CHECK (guardados > 0)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS recuentos_simulados (
        dia TEXT NOT NULL,
        lessonId TEXT NOT NULL,
        segmentId TEXT NOT NULL,
        tipo TEXT NOT NULL,
        cuenta INTEGER NOT NULL CHECK (cuenta > 0),
        PRIMARY KEY (dia, lessonId, segmentId, tipo)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS cuentas_demo (
        tipo TEXT PRIMARY KEY NOT NULL CHECK (tipo IN ('avance', 'nueva')),
        student_id TEXT NOT NULL UNIQUE REFERENCES cuentas(student_id)
      ) STRICT;
    `);
    enTransaccion(db, () => migrarCertificados(db));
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
  if (transaccionesActivas.has(db)) {
    db.exec('SAVEPOINT operacion');
    try {
      const resultado = ejecutar();
      db.exec('RELEASE operacion');
      return resultado;
    } catch (error) {
      db.exec('ROLLBACK TO operacion; RELEASE operacion');
      throw error;
    }
  }

  db.exec('BEGIN IMMEDIATE');
  transaccionesActivas.add(db);
  try {
    const resultado = ejecutar();
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  } finally {
    transaccionesActivas.delete(db);
  }
}
