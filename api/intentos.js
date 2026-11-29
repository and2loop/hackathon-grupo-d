import { randomUUID } from 'node:crypto';
import { findQuestion, findSegment, getTestSlots } from '../src/data/catalog.js';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';

/** @typedef {import('../src/test/attempts.js').Attempt} Attempt */

/** @param {string} studentId @param {Record<string, unknown>} datos */
function corregir(studentId, datos) {
  const { kind, lessonId, entry, answers } = datos;
  let preguntasPermitidas;
  if (kind === 'lesson') {
    const claves = typeof lessonId === 'string' ? getTestSlots(lessonId) : [];
    if (claves.length !== 8 || (entry !== 'before_video' && entry !== 'after_video') ||
        !Array.isArray(answers) || answers.length !== claves.length) {
      throw new ApiError('INVALID_ATTEMPT');
    }
    preguntasPermitidas = new Set(claves.flatMap((variantes) => variantes.map(({ id }) => id)));
  } else if (kind !== 'review' || lessonId !== null || entry !== null) {
    throw new ApiError('INVALID_ATTEMPT');
  }
  if (!Array.isArray(answers) || answers.length === 0) throw new ApiError('INVALID_ATTEMPT_ANSWER');

  const preguntasVistas = new Set();
  const clavesVistas = new Set();
  const fallos = [];
  const respuestas = answers.map((respuesta) => {
    const { questionId, chosen } = respuesta ?? {};
    const encontrada = findQuestion(questionId);
    if (!encontrada || preguntasVistas.has(questionId) || !Number.isInteger(chosen) ||
        chosen < 0 || chosen >= encontrada.question.options.length) {
      throw new ApiError('INVALID_ATTEMPT_ANSWER');
    }
    preguntasVistas.add(questionId);
    const { question, lesson } = encontrada;
    if (preguntasPermitidas) {
      if (!preguntasPermitidas.has(questionId) || clavesVistas.has(question.testSlot)) {
        throw new ApiError('INVALID_ATTEMPT');
      }
      clavesVistas.add(question.testSlot);
    }
    const correct = chosen === question.correct;
    if (!correct) {
      const destino = findSegment(question.segmentId);
      if (destino?.lesson.id !== lesson.id) throw new ApiError('INTERNAL_ERROR');
      fallos.push({ lessonId: lesson.id, segmentId: destino.segment.id });
    }
    return { questionId, chosen, correct };
  });

  const intento = /** @type {Attempt} */ ({
    id: randomUUID(), studentId, status: 'finalized', kind, lessonId, entry,
    createdAt: new Date().toISOString(),
    correctAnswers: respuestas.length - fallos.length,
    evaluatedAnswers: respuestas.length,
    answers: respuestas,
  });
  return { intento, fallos };
}

/** @param {import('node:sqlite').DatabaseSync} db */
export function createAttemptsService(db) {
  const insertarIntento = db.prepare(`
    INSERT INTO intentos (id, student_id, kind, lessonId, entry, createdAt, correctAnswers, evaluatedAnswers, answers)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const sumarFallo = db.prepare(`
    INSERT INTO recuentos (dia, lessonId, segmentId, tipo, cuenta) VALUES (?, ?, ?, 'fallo', 1)
    ON CONFLICT (dia, lessonId, segmentId, tipo) DO UPDATE SET cuenta = cuenta + 1
  `);
  const columnas = 'id, student_id AS studentId, kind, lessonId, entry, createdAt, correctAnswers, evaluatedAnswers, answers';
  const historial = db.prepare(`
    SELECT ${columnas} FROM intentos WHERE student_id = ? ORDER BY createdAt DESC, orden DESC
  `);
  const historialDeLeccion = db.prepare(`
    SELECT ${columnas} FROM intentos WHERE student_id = ? AND lessonId = ? ORDER BY createdAt DESC, orden DESC
  `);

  return {
    /** @param {string} studentId @param {Record<string, unknown>} datos @returns {Attempt} */
    saveAttempt(studentId, datos) {
      const { intento, fallos } = corregir(studentId, datos);
      const { id, kind, lessonId, entry, createdAt, correctAnswers, evaluatedAnswers, answers } = intento;
      enTransaccion(db, () => {
        insertarIntento.run(id, studentId, kind, lessonId, entry, createdAt,
          correctAnswers, evaluatedAnswers, JSON.stringify(answers));
        const dia = createdAt.slice(0, 10);
        for (const fallo of fallos) sumarFallo.run(dia, fallo.lessonId, fallo.segmentId);
      });
      return intento;
    },

    /** @param {string} studentId @param {string|null} [lessonId] @returns {Attempt[]} */
    listAttempts(studentId, lessonId = null) {
      const filas = lessonId === null ? historial.all(studentId) : historialDeLeccion.all(studentId, lessonId);
      return filas.map(({ answers, ...fila }) => /** @type {Attempt} */ ({
        ...fila, status: 'finalized', answers: JSON.parse(String(answers)),
      }));
    },
  };
}
