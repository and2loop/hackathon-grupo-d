import { randomBytes, randomUUID } from 'node:crypto';
import { course, getTestSlots } from '../src/data/catalog.js';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';
import { createCertificateSignatures } from './firmas-certificados.js';

/** @typedef {{id: string, courseId: string, edition: string, issuer: string, holderName: string,
 *   title: string, issuedAt: string, completedAt: string|null, code: string, status: 'vigente'|'revocado'}} Certificado */
/** @typedef {{id: string, title: string, reason: 'confirmation'|'passed_test'}} LeccionPendiente */

const edicionActual = {
  courseId: course.id,
  title: course.title,
  edition: '1',
  issuer: '480 Academy',
  lessons: course.modules.flatMap(({ lessons }) => lessons.map(({ id, title }) => ({
    id, title, requiresTest: getTestSlots(id).length > 0,
  }))),
};
const columnas = `id, course_id AS courseId, edition, issuer, holder_name AS holderName, title,
  issued_at AS issuedAt, completed_at AS completedAt, code, status`;

/** @param {string} valor */
export function validarNombreAcreditado(valor) {
  const nombre = valor.trim();
  if (nombre.split(/\s+/u).length < 2 || Buffer.byteLength(nombre) > 160) {
    throw new ApiError('CERTIFICATE_NAME_REQUIRED');
  }
  return nombre;
}

/** @param {import('node:sqlite').DatabaseSync} db
 *  @param {{storage: Pick<ReturnType<typeof import('./almacenamiento.js').createStudentStorage>, 'readProgress'>,
 *    edition?: typeof edicionActual, claveCifrado?: string}} dependencias */
export function createCertificatesService(db, { storage, edition = edicionActual, claveCifrado = process.env.CERTIFICADOS_CLAVE_CIFRADO }) {
  const firmas = createCertificateSignatures(db, claveCifrado);
  const buscarAprobados = db.prepare(`
    SELECT DISTINCT lessonId FROM intentos WHERE student_id = ?
      AND kind = 'lesson' AND evaluatedAnswers = 8 AND correctAnswers BETWEEN 6 AND 8
  `);
  const buscarCuenta = db.prepare('SELECT nombre FROM cuentas WHERE student_id = ?');
  const buscarFecha = db.prepare(`
    SELECT completed_at FROM finalizaciones_certificados WHERE student_id = ? AND course_id = ? AND edition = ?
  `);
  const registrarFecha = db.prepare(`
    INSERT INTO finalizaciones_certificados (student_id, course_id, edition, completed_at) VALUES (?, ?, ?, ?)
  `);
  const buscarEmitido = db.prepare(`
    SELECT ${columnas} FROM certificados WHERE student_id = ? AND course_id = ? AND edition = ?
    ORDER BY (status = 'vigente') DESC, rowid DESC LIMIT 1
  `);
  const emitir = db.prepare(`
    INSERT INTO certificados (id, student_id, course_id, edition, issuer, holder_name, title, issued_at,
      completed_at, code, status, replaces_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'vigente', ?)
    RETURNING ${columnas}
  `);
  const listar = db.prepare(`
    SELECT id, title, issued_at AS issuedAt FROM certificados WHERE student_id = ? ORDER BY rowid DESC
  `);
  const buscarDetallePropio = db.prepare(`SELECT ${columnas} FROM certificados WHERE student_id = ? AND id = ?`);
  const buscarTitular = db.prepare('SELECT student_id FROM certificados WHERE id = ?');
  const revocar = db.prepare(`
    UPDATE certificados SET status = 'revocado' WHERE id = ? RETURNING ${columnas}
  `);

  /** @param {string} studentId @param {Pick<Certificado, 'courseId'|'edition'|'issuer'|'title'>} datos
   * @param {string} nombre @param {string|null} fechaFin @param {string|null} [anterior] */
  function insertar(studentId, datos, nombre, fechaFin, anterior = null) {
    const certificado = /** @type {Certificado} */ (emitir.get(randomUUID(), studentId, datos.courseId, datos.edition,
      datos.issuer, nombre, datos.title, new Date().toISOString(), fechaFin, randomBytes(16).toString('base64url'), anterior));
    return detalleFirmado(certificado);
  }

  /** @param {Certificado} certificado */
  function detalleFirmado(certificado) {
    return { ...certificado, publicKey: firmas.publicar(certificado) };
  }

  /** @param {string} studentId */
  function estadoCurso(studentId, progreso = storage.readProgress(studentId, edition.courseId)) {
    const confirmadas = new Set(progreso?.completedLessonIds);
    const aprobadas = progreso ? new Set(buscarAprobados.all(studentId).map(({ lessonId }) => lessonId)) : new Set();
    /** @type {LeccionPendiente[]} */
    const pendingLessons = [];
    for (const { id, title, requiresTest } of edition.lessons) {
      if (!confirmadas.has(id)) pendingLessons.push({ id, title, reason: 'confirmation' });
      else if (requiresTest && !aprobadas.has(id)) pendingLessons.push({ id, title, reason: 'passed_test' });
    }
    return { enrolled: Boolean(progreso), pendingLessons };
  }

  /** @param {string} studentId */
  function cursoTerminado(studentId) {
    const progreso = storage.readProgress(studentId, edition.courseId);
    if (!progreso || progreso.completedLessonIds.length < edition.lessons.length) return false;
    const { pendingLessons } = estadoCurso(studentId, progreso);
    return pendingLessons.length === 0;
  }

  return {
    /** Observa la transición en la misma transacción que el progreso o el intento.
     * @template T @param {string} studentId @param {string} courseId @param {() => T} guardar */
    trackCompletion(studentId, courseId, guardar) {
      if (courseId !== edition.courseId) return guardar();
      return enTransaccion(db, () => {
        if (buscarFecha.get(studentId, courseId, edition.edition)) return guardar();
        const terminadoAntes = cursoTerminado(studentId);
        const resultado = guardar();
        if (terminadoAntes || cursoTerminado(studentId)) {
          const fecha = terminadoAntes ? null : new Date().toISOString();
          registrarFecha.run(studentId, courseId, edition.edition, fecha);
        }
        return resultado;
      });
    },

    /** @param {string} studentId @param {unknown} courseId */
    async issue(studentId, courseId) {
      if (courseId !== edition.courseId) throw new ApiError('COURSE_NOT_FOUND');
      return enTransaccion(db, () => {
        const existente = /** @type {Certificado|undefined} */ (buscarEmitido.get(studentId, courseId, edition.edition));
        if (existente) return { created: false, certificate: detalleFirmado(existente) };

        const estado = estadoCurso(studentId);
        if (!estado.enrolled || estado.pendingLessons.length > 0) throw new ApiError('COURSE_INCOMPLETE', estado);
        const cuenta = buscarCuenta.get(studentId);
        if (!cuenta) throw new ApiError('UNAUTHORIZED');
        const nombre = validarNombreAcreditado(String(cuenta.nombre));
        const fecha = /** @type {string|null} */ (buscarFecha.get(studentId, courseId, edition.edition)?.completed_at ?? null);
        return { created: true, certificate: insertar(studentId, edition, nombre, fecha) };
      });
    },

    /** @param {string} studentId */
    async list(studentId) {
      return listar.all(studentId);
    },

    /** @param {string} studentId @param {string} id */
    async get(studentId, id) {
      return enTransaccion(db, () => {
        const certificado = /** @type {Certificado|undefined} */ (buscarDetallePropio.get(studentId, id));
        if (!certificado) throw new ApiError('CERTIFICATE_NOT_AVAILABLE');
        return detalleFirmado(certificado);
      });
    },

    /** @param {string} id */
    async revoke(id) {
      return enTransaccion(db, () => {
        const certificado = revocar.get(id);
        if (!certificado) throw new ApiError('CERTIFICATE_NOT_AVAILABLE');
        return certificado;
      });
    },

    /** @param {string} id @param {string} nombreAcreditado */
    async replace(id, nombreAcreditado) {
      const nombre = validarNombreAcreditado(nombreAcreditado);
      return enTransaccion(db, () => {
        const titular = buscarTitular.get(id);
        if (!titular) throw new ApiError('CERTIFICATE_NOT_AVAILABLE');
        const studentId = String(titular.student_id);
        const anterior = /** @type {Certificado} */ (buscarDetallePropio.get(studentId, id));
        const actual = buscarEmitido.get(studentId, anterior.courseId, anterior.edition);
        if (actual.id !== id) throw new ApiError('CERTIFICATE_ALREADY_REPLACED');
        revocar.run(id);
        return insertar(studentId, anterior, nombre, anterior.completedAt, id);
      });
    },
  };
}
