import { createHttpRecords } from '../almacenamiento/http.js';
import { academyApiPrivacy } from '../almacenamiento/privacy.js';

const ruta = (courseId) => `/progreso/${encodeURIComponent(courseId)}`;

/**
 * @param {import('../almacenamiento/http.js').Enviar} enviar
 * @returns {import('./storage.js').ProgressStore}
 */
export function createHttpProgressStore(enviar) {
  const records = createHttpRecords(enviar);
  return {
    privacy: academyApiPrivacy,
    read(studentId, courseId) {
      return records.read(studentId, ruta(courseId));
    },

    update(studentId, courseId, change) {
      return records.update(studentId, ruta(courseId), change);
    },
  };
}
