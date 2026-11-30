import { academyApiPrivacy } from '../almacenamiento/privacy.js';

/** @typedef {{questionId: string, chosen: number}} AttemptAnswer */
/** @typedef {import('../leccion/index.js').TestEntry} TestEntry */
/** @typedef {{kind: 'lesson'|'review', lessonId: string|null, entry: TestEntry|null, answers: AttemptAnswer[]}} AttemptSubmission */
/** @typedef {Omit<AttemptSubmission, 'answers'> & {
 *   id: string, studentId: string, status: 'finalized', createdAt: string,
 *   correctAnswers: number, evaluatedAnswers: number,
 *   answers: Array<AttemptAnswer & {correct: boolean}>,
 * }} Attempt */

/** @typedef {{method: 'GET'|'POST', path: string, body?: AttemptSubmission}} AttemptRequest */
/** @typedef {{status: number, body: unknown, etag?: string|null}} AttemptResponse */
/** @typedef {(studentId: string, request: AttemptRequest) => Promise<AttemptResponse>} SendAttemptRequest */

/** @param {AttemptResponse} response */
function readResponse({ status, body }) {
  if (status >= 200 && status < 300) return body;
  const failure = /** @type {{code?: unknown, message?: unknown}|null} */ (body);
  const message = typeof failure?.message === 'string' ? failure.message : 'No se ha podido acceder a los intentos.';
  const code = typeof failure?.code === 'string' ? failure.code : 'ATTEMPTS_HTTP_ERROR';
  throw Object.assign(new Error(message), { code });
}

/**
 * Devuelve el cuerpo de las respuestas 2xx para Test y Perfil.
 * Los errores HTTP conservan el código y el mensaje de la API.
 * @param {SendAttemptRequest} send Transporte que verifica la sesión y añade el token.
 */
export function createHttpAttempts(send) {
  return {
    privacy: academyApiPrivacy,

    /** @param {string} studentId @returns {Promise<Attempt[]>} */
    async listAttempts(studentId) {
      const response = await send(studentId, { method: 'GET', path: '/intentos' });
      return /** @type {Attempt[]} */ (readResponse(response));
    },

    /** @param {string} studentId @param {AttemptSubmission} body @returns {Promise<Attempt>} */
    async saveAttempt(studentId, body) {
      const response = await send(studentId, { method: 'POST', path: '/intentos', body });
      return /** @type {Attempt} */ (readResponse(response));
    },
  };
}
