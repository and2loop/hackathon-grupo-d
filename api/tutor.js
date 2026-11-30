/**
 * Tutor digital del alumno: `POST /tutor`.
 *
 * La API valida la pregunta, borra los datos personales, añade el texto de la lección, comprueba
 * el límite diario y llama al modelo. Al modelo no le llegan ni el `studentId` ni el nombre: el
 * identificador solo se usa aquí para contar mensajes (SPEC §5 y §6).
 *
 * @module api/tutor
 */

import { findLesson, findModuleOfLesson, findSegment, getSegments, loadTranscript, secondsToMMSS } from '../src/data/catalog.js';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';

/** Mensajes que se mandan al modelo: la pregunta actual y la conversación reciente (SPEC §9). */
export const MAXIMO_MENSAJES = 4;
/** Preguntas al tutor por alumno y día (SPEC §9: 20 mensajes al mes es el uso esperado). */
export const LIMITE_MENSAJES_DIA = 20;

const LIMITE_PREGUNTA = 600;
const LIMITE_RESPUESTA = 1200;
/** Los mensajes anteriores son preguntas y respuestas ya aceptadas: caben las dos. */
const LIMITE_MENSAJE = Math.max(LIMITE_PREGUNTA, LIMITE_RESPUESTA);

/** @param {unknown} dato @returns {dato is Record<string, unknown>} */
function esObjeto(dato) {
  return dato !== null && typeof dato === 'object' && !Array.isArray(dato);
}

/**
 * Quita lo que parezca un dato personal (email, teléfono y DNI/NIE) de un texto que va a ir al
 * modelo. Se aplica a la pregunta y a los últimos mensajes, antes de construir el contexto.
 * @param {string} texto
 * @returns {string}
 */
export function limpiarDatosPersonales(texto) {
  return texto
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, ' [email borrado] ')
    .replace(/(?<!\d)(?:\+34[\s-]?)?[6789]\d{2}(?:[\s-]?\d{3}){2}(?!\d)/g, ' [teléfono borrado] ')
    .replace(/\b\d{8}[\s-]?[A-Za-z]\b/g, ' [DNI borrado] ');
}

/**
 * Modelo del tutor. Recibe el contexto de la lección, la pregunta limpia y los últimos mensajes,
 * y devuelve la respuesta con los tramos que cita. La API no le pasa el `studentId` ni el nombre.
 * @typedef {(entrada: {lesson: {id: string, title: string, moduleTitle: string|null},
 *   tramos: Array<{segmentId: string, title: string, explanation: string, start: number, end: number, texto: string}>,
 *   texto: string, question: string, messages: Array<{role: 'user'|'assistant', text: string}>}) =>
 *   Promise<{text: string, segmentIds?: string[]}>|{text: string, segmentIds?: string[]}} ModeloTutor
 */

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {ModeloTutor|null|undefined} modelo Modelo de la API. `null` deja la ruta sin modelo.
 */
export function createTutorService(db, modelo) {
  const consultarCuenta = db.prepare('SELECT cuenta FROM tutor_mensajes WHERE student_id = ? AND dia = ?');
  const sumarCuenta = db.prepare(`
    INSERT INTO tutor_mensajes (student_id, dia, cuenta) VALUES (?, ?, 1)
    ON CONFLICT (student_id, dia) DO UPDATE SET cuenta = tutor_mensajes.cuenta + 1
  `);

  /** @param {string} studentId @param {string} dia */
  function mensajesDeHoy(studentId, dia) {
    return Number(consultarCuenta.get(studentId, dia)?.cuenta ?? 0);
  }

  /** @param {unknown} datos @returns {{question: string, lessonId: string, messages: Array<{role: 'user'|'assistant', text: string}>}} */
  function validar(datos) {
    if (!esObjeto(datos)) throw new ApiError('INVALID_TUTOR_QUESTION');
    const { question, lessonId, messages } = datos;

    if (typeof question !== 'string' || question.trim().length === 0 ||
        question.trim().length > LIMITE_PREGUNTA) {
      throw new ApiError('INVALID_TUTOR_QUESTION');
    }
    if (typeof lessonId !== 'string' || !findLesson(lessonId)) {
      throw new ApiError(typeof lessonId === 'string' && lessonId.length > 0 ? 'LESSON_NOT_FOUND' : 'INVALID_TUTOR_CONTEXT');
    }
    if (messages !== undefined && !Array.isArray(messages)) throw new ApiError('INVALID_TUTOR_CONTEXT');

    const lista = messages ?? [];
    if (lista.length > MAXIMO_MENSAJES) throw new ApiError('INVALID_TUTOR_CONTEXT');
    for (const mensaje of lista) {
      if (!esObjeto(mensaje) || (mensaje.role !== 'user' && mensaje.role !== 'assistant') ||
          typeof mensaje.text !== 'string' || mensaje.text.trim().length === 0 ||
          mensaje.text.length > LIMITE_MENSAJE) {
        throw new ApiError('INVALID_TUTOR_CONTEXT');
      }
    }
    return { question, lessonId, messages: lista };
  }

  /**
   * Texto de la lección para el modelo: título, tramos con su transcripción y la conversación.
   * @param {string} lessonId
   */
  function contexto(lessonId) {
    const lesson = findLesson(lessonId);
    const transcripcion = loadTranscript(lessonId);
    const oraciones = transcripcion?.sentences ?? [];
    const tramos = getSegments(lessonId).map((segment) => {
      const [primera, ultima] = segment.sentences;
      return {
        segmentId: segment.id,
        title: segment.title,
        explanation: segment.explanation,
        start: segment.start,
        end: segment.end,
        texto: oraciones.slice(primera, ultima + 1).map((oracion) => oracion.text).join(' '),
      };
    });
    return {
      lesson: {
        id: lesson.id,
        title: lesson.title,
        moduleTitle: findModuleOfLesson(lessonId)?.title ?? null,
      },
      tramos,
      texto: oraciones.map((oracion) => oracion.text).join(' '),
    };
  }

  /** @param {string[]} segmentIds @returns {Array<{segmentId: string, seconds: number, label: string}>} */
  function citas(segmentIds) {
    return segmentIds
      .map((segmentId) => findSegment(segmentId)?.segment)
      .filter(Boolean)
      .map((segment) => ({
        segmentId: segment.id,
        seconds: segment.start,
        label: `Ver ${secondsToMMSS(segment.start)}`,
      }));
  }

  return {
    limite: LIMITE_MENSAJES_DIA,

    /**
     * Responde una pregunta del alumno sobre la lección en la que está.
     * @param {string} studentId Solo para el límite diario: no sale de la API.
     * @param {unknown} datos `{ question, lessonId, messages? }`
     * @returns {Promise<{answer: string, citations: Array<{segmentId: string, seconds: number, label: string}>, usage: {used: number, limit: number, remaining: number}}>}
     */
    async ask(studentId, datos) {
      const { question, lessonId, messages } = validar(datos);
      const dia = new Date().toISOString().slice(0, 10);
      const usados = mensajesDeHoy(studentId, dia);
      if (usados >= LIMITE_MENSAJES_DIA) throw new ApiError('TUTOR_LIMIT');
      if (!modelo) throw new ApiError('MODEL_NOT_DEFINED');

      const limpio = {
        question: limpiarDatosPersonales(question),
        messages: messages.map((mensaje) => ({ role: mensaje.role, text: limpiarDatosPersonales(mensaje.text) })),
      };

      /** @type {{text?: unknown, segmentIds?: unknown}} */
      let respuesta;
      try {
        respuesta = await modelo({ ...contexto(lessonId), ...limpio });
      } catch {
        throw new ApiError('MODEL_ERROR');
      }
      if (!esObjeto(respuesta) || typeof respuesta.text !== 'string' || respuesta.text.trim().length === 0) {
        throw new ApiError('MODEL_ERROR');
      }
      const segmentIds = Array.isArray(respuesta.segmentIds)
        ? respuesta.segmentIds.filter((id) => typeof id === 'string')
        : [];

      const used = enTransaccion(db, () => {
        sumarCuenta.run(studentId, dia);
        return mensajesDeHoy(studentId, dia);
      });

      return {
        answer: respuesta.text.slice(0, LIMITE_RESPUESTA),
        citations: citas(segmentIds),
        usage: { used, limit: LIMITE_MENSAJES_DIA, remaining: Math.max(0, LIMITE_MENSAJES_DIA - used) },
      };
    },
  };
}
