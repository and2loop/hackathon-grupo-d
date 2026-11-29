/** @typedef {{questionId: string, chosen: number}} AttemptAnswer */
/** @typedef {import('../leccion/index.js').TestEntry} TestEntry */
/** @typedef {{kind: 'lesson'|'review', lessonId: string|null, entry: TestEntry|null, answers: AttemptAnswer[]}} AttemptSubmission */
/** @typedef {Omit<AttemptSubmission, 'answers'> & {
 *   id: string, studentId: string, status: 'finalized', createdAt: string,
 *   correctAnswers: number, evaluatedAnswers: number,
 *   answers: Array<AttemptAnswer & {correct: boolean}>,
 * }} Attempt */

/**
 * Conecta el servicio de Test y Perfil con el formato de intentos de la API.
 * @param {(studentId: string, request: {method: 'GET'|'POST', path: string, body?: AttemptSubmission}) => Promise<unknown>} send
 * Transporte que verifica la sesión activa y añade el token.
 */
export function createHttpAttempts(send) {
  return {
    /** @param {string} studentId @returns {Promise<Attempt[]>} */
    async listAttempts(studentId) {
      return /** @type {Attempt[]} */ (await send(studentId, { method: 'GET', path: '/intentos' }));
    },

    /** @param {string} studentId @param {AttemptSubmission} body @returns {Promise<Attempt>} */
    async saveAttempt(studentId, body) {
      return /** @type {Attempt} */ (await send(studentId, { method: 'POST', path: '/intentos', body }));
    },
  };
}
