/**
 * Tutor digital del alumno: el chat de dudas sobre el curso.
 *
 * La conversación vive en el móvil (ver `storage.js`); la API solo recibe la pregunta, los
 * últimos 4 mensajes y la lección, y devuelve la respuesta con los tramos citados. El envío no
 * está dentro del servicio: llega como parámetro, para poder probarlo sin red.
 *
 * @module tutor
 */

/** @typedef {import('../almacenamiento/http.js').Enviar} Enviar */
/** @typedef {import('./storage.js').ChatMessage} ChatMessage */
/** @typedef {import('./storage.js').ConversationStore} ConversationStore */
/** @typedef {import('./storage.js').TutorCitation} TutorCitation */

/** Preguntas por alumno y día que admite la API (SPEC §9). */
export const LIMITE_MENSAJES_DIA = 20;
/** Máximo de caracteres de una pregunta. */
export const LIMITE_PREGUNTA = 600;
/** Mensajes recientes que se mandan junto con la pregunta (SPEC §9). */
export const MAXIMO_MENSAJES = 4;

const tutorPrivacy = {
  storage: 'En el dispositivo, en AsyncStorage.',
  recipients: [
    'API de 480 Academy: pregunta, últimos 4 mensajes y lección, sin nombre ni identificador.',
    'Modelo del tutor: lo mismo, sin datos personales.',
  ],
};

/** Errores del tutor digital. Los códigos están en `src/tutor/README.md`. */
export class TutorError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.name = 'TutorError';
    this.code = code;
  }
}

/** @param {{status: number, body: any}} respuesta */
function leerRespuesta(respuesta) {
  if (respuesta.status >= 200 && respuesta.status < 300) return respuesta.body;
  const fallo = respuesta.body ?? {};
  const code = typeof fallo.code === 'string' ? fallo.code : 'TUTOR_HTTP_ERROR';
  const message = typeof fallo.message === 'string'
    ? fallo.message
    : 'No se ha podido contactar con el tutor. Inténtalo de nuevo.';
  throw new TutorError(code, message);
}

/**
 * @param {Object} dependencias
 * @param {ConversationStore} store Conversación en el móvil.
 * @param {Enviar} send Transporte a la API (sin red dentro del servicio).
 */
export function createTutorService({ store, send }) {
  /** @param {string} studentId @returns {Promise<ChatMessage[]>} */
  async function leerMensajes(studentId) {
    try {
      return (await store.read(studentId)).messages;
    } catch {
      throw new TutorError('STORAGE_ERROR', 'No se ha podido leer la conversación con el tutor.');
    }
  }

  return {
    privacy: tutorPrivacy,

    /** @param {string} studentId @returns {Promise<ChatMessage[]>} Historial completo, en orden. */
    async history(studentId) {
      return leerMensajes(studentId);
    },

    /**
     * Pregunta al tutor y guarda el intercambio en el móvil.
     * @param {string} studentId
     * @param {{lessonId: string, question: string}} datos
     * @returns {Promise<{answer: string, citations: TutorCitation[], usage: {used: number, limit: number, remaining: number}, messages: ChatMessage[]}>}
     */
    async ask(studentId, { lessonId, question }) {
      if (typeof question !== 'string' || question.trim().length === 0) {
        throw new TutorError('QUESTION_EMPTY', 'Escribe tu pregunta antes de enviarla.');
      }
      if (question.trim().length > LIMITE_PREGUNTA) {
        throw new TutorError('QUESTION_TOO_LONG', `La pregunta no puede pasar de ${LIMITE_PREGUNTA} caracteres.`);
      }
      if (typeof lessonId !== 'string' || lessonId.trim().length === 0) {
        throw new TutorError('INVALID_TUTOR_CONTEXT', 'Elige la lección sobre la que quieres preguntar.');
      }

      const historial = await leerMensajes(studentId);
      const recientes = historial.slice(-MAXIMO_MENSAJES);

      /** @type {{status: number, body: any}} */
      let respuesta;
      try {
        respuesta = await send(studentId, {
          method: 'POST',
          path: '/tutor',
          body: { question: question.trim(), lessonId, messages: recientes },
        });
      } catch {
        throw new TutorError('TUTOR_HTTP_ERROR', 'No se ha podido contactar con el tutor. Comprueba la conexión.');
      }
      const { answer, citations, usage } = leerRespuesta(respuesta);
      if (typeof answer !== 'string' || !Array.isArray(citations) || !usage) {
        throw new TutorError('TUTOR_HTTP_ERROR', 'El tutor ha respondido con un formato que la app no entiende.');
      }

      /** @type {{messages: ChatMessage[]}} */
      let guardada;
      try {
        guardada = await store.update(studentId, (actual) => ({
          messages: [
            ...actual.messages,
            { role: 'user', text: question.trim() },
            { role: 'assistant', text: answer, citations },
          ],
        }));
      } catch {
        throw new TutorError('STORAGE_ERROR', 'No se ha podido guardar la conversación con el tutor.');
      }

      return { answer, citations, usage, messages: guardada.messages };
    },

    /**
     * «Borrar historial del tutor» desde Perfil.
     * @param {string} studentId
     * @returns {Promise<'deleted'|'empty'>}
     */
    async deleteHistory(studentId) {
      try {
        return (await store.remove(studentId)) ? 'deleted' : 'empty';
      } catch {
        throw new TutorError('STORAGE_ERROR', 'No se ha podido borrar la conversación con el tutor.');
      }
    },
  };
}
