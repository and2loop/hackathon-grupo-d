/** @param {import('node:sqlite').DatabaseSync} db */
export function migrarCertificados(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS certificados (
      id TEXT PRIMARY KEY NOT NULL,
      student_id TEXT NOT NULL REFERENCES cuentas(student_id),
      course_id TEXT NOT NULL,
      edition TEXT NOT NULL,
      issuer TEXT NOT NULL,
      holder_name TEXT NOT NULL,
      title TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('vigente', 'revocado')),
      replaces_id TEXT UNIQUE REFERENCES certificados(id)
    ) STRICT;

    CREATE UNIQUE INDEX IF NOT EXISTS certificados_vigentes
      ON certificados(student_id, course_id, edition) WHERE status = 'vigente';
    CREATE INDEX IF NOT EXISTS certificados_historial ON certificados(student_id, course_id, edition);
    CREATE INDEX IF NOT EXISTS intentos_aprobados_certificados ON intentos(student_id, lessonId)
      WHERE kind = 'lesson' AND evaluatedAnswers = 8 AND correctAnswers BETWEEN 6 AND 8;

    CREATE TABLE IF NOT EXISTS finalizaciones_certificados (
      student_id TEXT NOT NULL REFERENCES cuentas(student_id),
      course_id TEXT NOT NULL,
      edition TEXT NOT NULL,
      completed_at TEXT,
      PRIMARY KEY (student_id, course_id, edition)
    ) STRICT;

    CREATE TABLE IF NOT EXISTS firmas_certificados (
      certificado_id TEXT PRIMARY KEY NOT NULL REFERENCES certificados(id),
      private_key BLOB NOT NULL,
      public_key_hash BLOB NOT NULL CHECK (length(public_key_hash) = 32),
      signature BLOB NOT NULL CHECK (length(signature) = 64)
    ) STRICT;

    CREATE TABLE IF NOT EXISTS empresas (
      id TEXT PRIMARY KEY NOT NULL,
      nombre TEXT NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS administradores_empresa (
      empresa_id TEXT NOT NULL REFERENCES empresas(id),
      student_id TEXT NOT NULL REFERENCES cuentas(student_id),
      PRIMARY KEY (student_id, empresa_id)
    ) STRICT;

    CREATE TABLE IF NOT EXISTS empleados_empresa (
      empresa_id TEXT NOT NULL REFERENCES empresas(id),
      student_id TEXT NOT NULL REFERENCES cuentas(student_id),
      PRIMARY KEY (student_id, empresa_id)
    ) STRICT;

    CREATE TABLE IF NOT EXISTS cuentas_demo_certificados (
      tipo TEXT PRIMARY KEY NOT NULL CHECK (tipo IN ('certificado', 'admin')),
      student_id TEXT NOT NULL UNIQUE REFERENCES cuentas(student_id)
    ) STRICT;
  `);
  const columnas = db.prepare('PRAGMA table_info(certificados)').all();
  if (!columnas.some(({ name }) => name === 'completed_at')) {
    db.exec('ALTER TABLE certificados ADD COLUMN completed_at TEXT;');
  }
}
