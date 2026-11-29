import { asyncStoragePrivacy } from '../almacenamiento/privacy.js';

/**
 * @typedef {Object} LessonPosition
 * @property {number} [positionSeconds]
 * @property {string} [videoId]
 * @property {string} [segmentId] ID del clip en v2 o del tramo en registros v1.
 */

/**
 * @typedef {Object} CourseProgress
 * @property {string[]} completedLessonIds
 * @property {string|null} resumeLessonId
 * @property {Record<string, LessonPosition>} positions
 */

/**
 * @typedef {Object} ProgressStore
 * @property {import('../almacenamiento/privacy.js').ProviderPrivacy} [privacy]
 * @property {(studentId: string, courseId: string) => Promise<CourseProgress|null>} read
 * @property {(studentId: string, courseId: string, change: (current: CourseProgress|null) => CourseProgress) => Promise<CourseProgress>} update
 */

/**
 * @typedef {Object} AsyncStorageBackend
 * @property {(key: string) => Promise<string|null>} getItem
 * @property {(key: string, value: string) => Promise<void>} setItem
 */

/** @type {WeakMap<AsyncStorageBackend, Map<string, Promise<unknown>>>} */
const pendingByBackend = new WeakMap();

/**
 * Conserva una inscripción completa por clave y serializa los cambios concurrentes.
 * @param {AsyncStorageBackend} asyncStorage Instancia compartida de AsyncStorage.
 * @returns {ProgressStore}
 */
export function createAsyncStorageProgressStore(asyncStorage) {
  let pending = pendingByBackend.get(asyncStorage);
  if (!pending) {
    pending = new Map();
    pendingByBackend.set(asyncStorage, pending);
  }

  const keyFor = (studentId, courseId) => `@480-academy/cursos/v1:${JSON.stringify([studentId, courseId])}`;

  /** @param {string} key @returns {Promise<CourseProgress|null>} */
  async function readEntry(key) {
    const value = await asyncStorage.getItem(key);
    if (value === null) return null;

    const entry = JSON.parse(value);
    if (!entry || !Array.isArray(entry.completedLessonIds) || !entry.positions ||
        typeof entry.positions !== 'object' || Array.isArray(entry.positions)) {
      throw new Error('El registro de progreso tiene un formato inválido.');
    }
    return entry;
  }

  return {
    privacy: asyncStoragePrivacy,
    read(studentId, courseId) {
      return readEntry(keyFor(studentId, courseId));
    },

    update(studentId, courseId, change) {
      const key = keyFor(studentId, courseId);
      const operation = (pending.get(key) ?? Promise.resolve()).then(async () => {
        const current = await readEntry(key);
        const next = change(current);
        if (next !== current) await asyncStorage.setItem(key, JSON.stringify(next));
        return next;
      });

      // Un fallo se devuelve a su llamada y deja que se ejecuten los cambios siguientes.
      const settled = operation.catch(() => {});
      pending.set(key, settled);
      return operation.finally(() => {
        if (pending.get(key) === settled) pending.delete(key);
      });
    },
  };
}
