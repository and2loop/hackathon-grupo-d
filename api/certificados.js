import { randomBytes, randomUUID } from 'node:crypto';
import { course, getTestSlots } from '../src/data/catalog.js';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';

/** @typedef {{id: string, courseId: string, edition: string, issuer: string, holderName: string,
 *   title: string, issuedAt: string, code: string, status: 'vigente'|'revocado'}} Certificado */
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
  issued_at AS issuedAt, code, status`;

/** @param {import('node:sqlite').DatabaseSync} db
 *  @param {{storage: Pick<ReturnType<typeof import('./almacenamiento.js').createStudentStorage>, 'readProgress'>,
 *    edition?: typeof edicionActual}} dependencias */
export function createCertificatesService(db, { storage, edition = edicionActual }) {
  const buscarAprobados = db.prepare(`
    SELECT DISTINCT lessonId FROM intentos WHERE student_id = ?
      AND kind = 'lesson' AND evaluatedAnswers = 8 AND correctAnswers BETWEEN 6 AND 8
  `);
  const buscarCuenta = db.prepare('SELECT nombre FROM cuentas WHERE student_id = ?');
  const buscarEmitido = db.prepare(`
    SELECT ${columnas} FROM certificados WHERE student_id = ? AND course_id = ? AND edition = ?
    ORDER BY (status = 'vigente') DESC, rowid DESC LIMIT 1
  `);
  const emitir = db.prepare(`
    INSERT INTO certificados (id, student_id, course_id, edition, issuer, holder_name, title, issued_at,
      code, status, replaces_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'vigente', ?)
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
   * @param {string} nombre @param {string|null} [anterior] @returns {Certificado} */
  function insertar(studentId, datos, nombre, anterior = null) {
    return /** @type {Certificado} */ (emitir.get(randomUUID(), studentId, datos.courseId, datos.edition,
      datos.issuer, nombre, datos.title, new Date().toISOString(), randomBytes(16).toString('base64url'), anterior));
  }

  return {
    /** @param {string} studentId @param {unknown} courseId */
    async issue(studentId, courseId) {
      if (courseId !== edition.courseId) throw new ApiError('COURSE_NOT_FOUND');
      return enTransaccion(db, () => {
        const existente = buscarEmitido.get(studentId, courseId, edition.edition);
        if (existente) return { created: false, certificate: existente };

        const progreso = storage.readProgress(studentId, courseId);
        const confirmadas = new Set(progreso?.completedLessonIds);
        const aprobadas = new Set(buscarAprobados.all(studentId).map(({ lessonId }) => lessonId));
        /** @type {LeccionPendiente[]} */
        const pendingLessons = [];
        for (const { id, title, requiresTest } of edition.lessons) {
          if (!confirmadas.has(id)) pendingLessons.push({ id, title, reason: 'confirmation' });
          else if (requiresTest && !aprobadas.has(id)) pendingLessons.push({ id, title, reason: 'passed_test' });
        }
        if (!progreso || pendingLessons.length > 0) {
          throw new ApiError('COURSE_INCOMPLETE', { pendingLessons, enrolled: Boolean(progreso) });
        }
        const cuenta = buscarCuenta.get(studentId);
        if (!cuenta) throw new ApiError('UNAUTHORIZED');
        return { created: true, certificate: insertar(studentId, edition, String(cuenta.nombre)) };
      });
    },

    /** @param {string} studentId */
    async list(studentId) {
      return listar.all(studentId);
    },

    /** @param {string} studentId @param {string} id */
    async get(studentId, id) {
      const certificado = buscarDetallePropio.get(studentId, id);
      if (!certificado) throw new ApiError('CERTIFICATE_NOT_AVAILABLE');
      return certificado;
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
      const nombre = nombreAcreditado.trim();
      if (!nombre || Buffer.byteLength(nombre) > 160) throw new ApiError('INVALID_ACCOUNT');
      return enTransaccion(db, () => {
        const titular = buscarTitular.get(id);
        if (!titular) throw new ApiError('CERTIFICATE_NOT_AVAILABLE');
        const studentId = String(titular.student_id);
        const anterior = /** @type {Certificado} */ (buscarDetallePropio.get(studentId, id));
        const actual = buscarEmitido.get(studentId, anterior.courseId, anterior.edition);
        if (actual.id !== id) throw new ApiError('CERTIFICATE_ALREADY_REPLACED');
        revocar.run(id);
        return insertar(studentId, anterior, nombre, id);
      });
    },
  };
}
