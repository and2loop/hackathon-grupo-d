import { createHash } from 'node:crypto';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';

/** @param {unknown} datos */
export function etiqueta(datos) {
  return '"' + createHash('sha256').update(JSON.stringify(datos)).digest('base64url') + '"';
}

/** @param {unknown} datos @returns {datos is Record<string, unknown>} */
function esObjeto(datos) {
  return datos !== null && typeof datos === 'object' && !Array.isArray(datos);
}

/** @param {unknown} dato @returns {dato is string} */
function esId(dato) {
  return typeof dato === 'string' && dato.trim().length > 0;
}

/** @param {unknown} datos @returns {import('../src/cursos/storage.js').CourseProgress} */
function validarProgreso(datos) {
  if (!esObjeto(datos) || !Array.isArray(datos.completedLessonIds) || !datos.completedLessonIds.every(esId) ||
      !(datos.resumeLessonId === null || esId(datos.resumeLessonId)) || !esObjeto(datos.positions)) {
    throw new ApiError('INVALID_PROGRESS');
  }

  const posiciones = Object.entries(datos.positions).map(([id, posicion]) => {
    if (!esId(id) || !esObjeto(posicion)) throw new ApiError('INVALID_PROGRESS');
    const { positionSeconds, videoId, segmentId } = posicion;
    /** @type {import('../src/cursos/storage.js').LessonPosition} */
    const marcador = {};
    if (positionSeconds !== undefined) {
      if (typeof positionSeconds !== 'number' || !Number.isFinite(positionSeconds) || positionSeconds < 0) {
        throw new ApiError('INVALID_PROGRESS');
      }
      marcador.positionSeconds = positionSeconds;
    }
    if (videoId !== undefined) {
      if (!esId(videoId)) throw new ApiError('INVALID_PROGRESS');
      marcador.videoId = videoId;
    }
    if (segmentId !== undefined) {
      if (!esId(segmentId)) throw new ApiError('INVALID_PROGRESS');
      marcador.segmentId = segmentId;
    }
    return [id, marcador];
  });
  return {
    completedLessonIds: datos.completedLessonIds,
    resumeLessonId: datos.resumeLessonId,
    positions: Object.fromEntries(posiciones),
  };
}

/** @param {unknown} datos @returns {import('../src/perfil/storage.js').ProfileSettings} */
function validarPerfil(datos) {
  if (!esObjeto(datos) || !(datos.localDisplayName === null || esId(datos.localDisplayName)) ||
      typeof datos.notificationsEnabled !== 'boolean') {
    throw new ApiError('INVALID_PROFILE');
  }
  return { localDisplayName: datos.localDisplayName, notificationsEnabled: datos.notificationsEnabled };
}

/** @param {import('node:sqlite').DatabaseSync} db */
export function createStudentStorage(db) {
  const consultarProgreso = db.prepare('SELECT datos FROM progreso WHERE student_id = ? AND course_id = ?');
  const guardarProgreso = db.prepare(`
    INSERT INTO progreso (student_id, course_id, datos) VALUES (?, ?, ?)
    ON CONFLICT (student_id, course_id) DO UPDATE SET datos = excluded.datos
  `);
  const consultarPerfil = db.prepare('SELECT datos FROM perfil WHERE student_id = ?');
  const guardarPerfil = db.prepare(`
    INSERT INTO perfil (student_id, datos) VALUES (?, ?)
    ON CONFLICT (student_id) DO UPDATE SET datos = excluded.datos
  `);
  const borrarPerfil = db.prepare('DELETE FROM perfil WHERE student_id = ?');

  /** @param {string} studentId @param {string} courseId */
  function readProgress(studentId, courseId) {
    return JSON.parse(consultarProgreso.get(studentId, courseId)?.datos ?? 'null');
  }

  /** @param {string} studentId */
  function readProfile(studentId) {
    return JSON.parse(consultarPerfil.get(studentId)?.datos ?? 'null');
  }

  /** @param {string|undefined} version @param {() => unknown} leer @param {() => void} guardar */
  function guardarRegistro(version, leer, guardar) {
    enTransaccion(db, () => {
      if (version !== undefined && version !== etiqueta(leer())) throw new ApiError('STALE_RECORD');
      guardar();
    });
  }

  return {
    readProgress,
    readProfile,

    /** @param {string} studentId @param {string} courseId @param {unknown} datos @param {string} [version] */
    writeProgress(studentId, courseId, datos, version) {
      const progreso = validarProgreso(datos);
      guardarRegistro(version, () => readProgress(studentId, courseId), () => {
        guardarProgreso.run(studentId, courseId, JSON.stringify(progreso));
      });
      return progreso;
    },

    /** @param {string} studentId @param {unknown} datos @param {string} [version] */
    writeProfile(studentId, datos, version) {
      const perfil = validarPerfil(datos);
      guardarRegistro(version, () => readProfile(studentId), () => {
        guardarPerfil.run(studentId, JSON.stringify(perfil));
      });
      return perfil;
    },

    /** @param {string} studentId */
    removeProfile(studentId) {
      return borrarPerfil.run(studentId).changes > 0;
    },
  };
}
