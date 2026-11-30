/**
 * Repaso: tests de las lecciones que elija el alumno (mockup «Repaso tests 1 · Generador»).
 *
 * Las preguntas salen del banco de las lecciones elegidas, primero las que el alumno falló
 * (del fallo más reciente al más antiguo), después las que nunca vio y al final las que ya
 * respondió. No hay IA en tiempo real: es inmediato y cuesta 0 €. El test se guarda con
 * `POST /intentos` como `kind: 'review'` y el historial se lee de `GET /intentos`.
 *
 * @module repaso
 */

import { course, findLesson, findQuestion, findSegment, getQuestions, secondsToMMSS } from '../data/catalog.js';

/** @typedef {import('../data/catalog.js').Question} Question */
/** @typedef {import('../test/attempts.js').Attempt} Attempt */
/** @typedef {ReturnType<typeof import('../test/attempts.js').createHttpAttempts>} Attempts */
/** @typedef {{id: string, prompt: string, options: string[]}} ReviewCard */
/** @typedef {{kind: 'review', courseId: string, lessonIds: string[], questions: ReviewCard[]}} ReviewSession */
/** @typedef {{questionId: string, optionIndex: number, correctOptionIndex: number, correct: boolean, explanation: string, reviewLabel: string|null}} Feedback */
/** @typedef {{studentId: string, selections: Map<string, {question: Question, order: number[]}>, feedback: Map<string, Feedback>, saved?: Attempt}} ReviewState */

/** Número máximo de preguntas de un test de repaso (el banco más grande de una lección tiene 30). */
export const MAXIMO_PREGUNTAS = 30;

const errorMessages = {
  COURSE_NOT_FOUND: 'El curso elegido no está en el catálogo.',
  LESSON_NOT_FOUND: 'Hay lecciones elegidas que no existen.',
  INVALID_COUNT: `Elige entre 1 y ${MAXIMO_PREGUNTAS} preguntas.`,
  NO_QUESTIONS: 'Las lecciones elegidas no tienen preguntas de repaso.',
  SESSION_NOT_FOUND: 'El test de repaso no está disponible para este alumno.',
  INVALID_ANSWER: 'Elige una opción válida de una pregunta del test.',
  ANSWER_ALREADY_REVIEWED: 'La respuesta ya está corregida.',
  REVIEW_NOT_AVAILABLE: 'Solo se puede repasar una pregunta fallada.',
  INCOMPLETE_TEST: 'Responde todas las preguntas antes de terminar el test.',
  ATTEMPT_SAVE_ERROR: 'No se ha podido guardar el intento. Vuelve a intentarlo.',
  HISTORY_ERROR: 'No se ha podido leer el historial de intentos.',
};

/** Errores del repaso. Los códigos están en `src/repaso/README.md`. */
export class RepasoError extends Error {
  /** @param {keyof typeof errorMessages} code @param {ErrorOptions} [options] */
  constructor(code, options) {
    super(errorMessages[code], options);
    this.name = 'RepasoError';
    this.code = code;
  }
}

/** @param {number} count @param {() => number} random */
function barajar(count, random) {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let last = order.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [order[last], order[other]] = [order[other], order[last]];
  }
  return order;
}

/** @template T @param {T[]} lista @param {() => number} random @returns {T[]} */
function mezclar(lista, random) {
  return barajar(lista.length, random).map((index) => lista[index]);
}

/** @param {Attempt} intento @returns {number} */
function porcentaje({ correctAnswers, evaluatedAnswers }) {
  return evaluatedAnswers > 0 ? Math.round((correctAnswers * 100) / evaluatedAnswers) : 0;
}

/**
 * @param {Object} dependencias
 * @param {Attempts} attempts Historial y guardado de intentos (el transporte de la sesión).
 * @param {() => number} [random] Inyectable para las pruebas.
 */
export function createRepasoService({ attempts, random = Math.random }) {
  /** @type {WeakMap<ReviewSession, ReviewState>} */
  const sessions = new WeakMap();

  /** @param {string} studentId @param {ReviewSession} session */
  function requireState(studentId, session) {
    const state = sessions.get(session);
    if (!state || state.studentId !== studentId) throw new RepasoError('SESSION_NOT_FOUND');
    return state;
  }

  /**
   * Ids de las preguntas falladas del banco, del fallo más reciente al más antiguo, y las ya vistas.
   * @param {Attempt[]} historial @param {Set<string>} idsBanco
   * @returns {{falladas: string[], vistas: Set<string>}}
   */
  function fallosDelHistorial(historial, idsBanco) {
    /** @type {string[]} */
    const falladas = [];
    const vistas = new Set();
    for (const intento of historial) {
      for (const respuesta of intento.answers ?? []) {
        if (!idsBanco.has(respuesta.questionId)) continue;
        vistas.add(respuesta.questionId);
        if (respuesta.correct === false && !falladas.includes(respuesta.questionId)) {
          falladas.push(respuesta.questionId);
        }
      }
    }
    return { falladas, vistas };
  }

  return {
    /**
     * Lecciones con banco, en orden de temario, para las casillas del generador.
     * El `studentId` se recibe por convención de las operaciones del servicio.
     * @param {string} studentId
     * @returns {Promise<Array<{lessonId: string, title: string, moduleId: string, moduleTitle: string, total: number}>>}
     */
    async listLessons(studentId) {
      return course.modules.flatMap((module) => module.lessons
        .filter((lesson) => getQuestions(lesson.id).length > 0)
        .map((lesson) => ({
          lessonId: lesson.id,
          title: lesson.title,
          moduleId: module.id,
          moduleTitle: module.title,
          total: getQuestions(lesson.id).length,
        })));
    },

    /**
     * Genera un test de repaso con el banco de las lecciones elegidas.
     * Si el historial no está disponible, genera sin prioridad de fallos.
     * @param {string} studentId
     * @param {{courseId: string, lessonIds: string[], count: number}} peticion
     * @returns {Promise<ReviewSession>}
     */
    async startReview(studentId, { courseId, lessonIds, count }) {
      if (courseId !== course.id) throw new RepasoError('COURSE_NOT_FOUND');
      if (!Array.isArray(lessonIds) || lessonIds.length === 0 ||
          !lessonIds.every((lessonId) => typeof lessonId === 'string' && findLesson(lessonId))) {
        throw new RepasoError('LESSON_NOT_FOUND');
      }
      if (!Number.isInteger(count) || count < 1 || count > MAXIMO_PREGUNTAS) {
        throw new RepasoError('INVALID_COUNT');
      }

      const elegidas = [...new Set(lessonIds)];
      const banco = elegidas.flatMap((lessonId) => getQuestions(lessonId));
      if (banco.length === 0) throw new RepasoError('NO_QUESTIONS');
      const idsBanco = new Set(banco.map(({ id }) => id));

      let falladas = [];
      let vistas = new Set();
      try {
        ({ falladas, vistas } = fallosDelHistorial(await attempts.listAttempts(studentId), idsBanco));
      } catch {
        // Sin historial el repaso sigue siendo posible: solo se pierde la prioridad de fallos.
      }

      const porId = new Map(banco.map((question) => [question.id, question]));
      const escogidas = [
        // Las falladas conservan su orden de recencia: primero el fallo más reciente.
        ...falladas.map((id) => porId.get(id)),
        ...mezclar(banco.filter(({ id }) => !vistas.has(id) && !falladas.includes(id)), random),
        ...mezclar(banco.filter(({ id }) => vistas.has(id) && !falladas.includes(id)), random),
      ].slice(0, count);

      const selections = new Map(escogidas.map((question) => {
        const order = barajar(question.options.length, random);
        return [question.id, { question, order }];
      }));
      /** @type {ReviewCard[]} */
      const questions = Array.from(selections.values(), ({ question, order }) => ({
        id: question.id,
        prompt: question.prompt,
        options: order.map((index) => question.options[index]),
      }));

      /** @type {ReviewSession} */
      const session = { kind: 'review', courseId, lessonIds: elegidas, questions };
      sessions.set(session, { studentId, selections, feedback: new Map() });
      return session;
    },

    /**
     * Corrige una respuesta del test de repaso. Volver a preguntar con la misma opción
     * devuelve la misma corrección; con otra, error.
     * @param {string} studentId @param {ReviewSession} session @param {string} questionId @param {number} optionIndex
     * @returns {Promise<Feedback>}
     */
    async answerReview(studentId, session, questionId, optionIndex) {
      const { selections, feedback } = requireState(studentId, session);
      const selection = selections.get(questionId);
      if (!selection || !Number.isInteger(optionIndex) || selection.order[optionIndex] === undefined) {
        throw new RepasoError('INVALID_ANSWER');
      }
      const previous = feedback.get(questionId);
      if (previous) {
        if (previous.optionIndex !== optionIndex) throw new RepasoError('ANSWER_ALREADY_REVIEWED');
        return { ...previous };
      }
      const { question, order } = selection;
      const correctOptionIndex = order.indexOf(question.correct);
      const correct = optionIndex === correctOptionIndex;
      const segment = correct ? undefined : findSegment(question.segmentId)?.segment;
      const answer = {
        questionId, optionIndex, correctOptionIndex, correct, explanation: question.explanation,
        reviewLabel: segment ? `Ver ${secondsToMMSS(segment.start)}` : null,
      };
      feedback.set(questionId, answer);
      return { ...answer };
    },

    /**
     * Destino de vídeo del tramo que explica la pregunta fallada. En un repaso las preguntas
     * vienen de varias lecciones: el destino lleva el `lessonId` de la pregunta.
     * @param {string} studentId @param {ReviewSession} session @param {string} questionId
     */
    async reviewQuestion(studentId, session, questionId) {
      const { feedback } = requireState(studentId, session);
      if (feedback.get(questionId)?.correct !== false) throw new RepasoError('REVIEW_NOT_AVAILABLE');
      const match = findQuestion(questionId);
      const segment = findSegment(match?.question.segmentId ?? '')?.segment;
      if (!match || !segment) throw new RepasoError('REVIEW_NOT_AVAILABLE');
      return {
        courseId: session.courseId,
        lessonId: match.lesson.id,
        mode: 'video',
        positionSeconds: segment.start,
        segmentTitle: segment.title,
      };
    },

    /**
     * Termina el test y lo guarda con `POST /intentos` (`kind: 'review'`). La segunda llamada
     * devuelve el mismo intento sin repetir el envío.
     * @param {string} studentId @param {ReviewSession} session
     * @returns {Promise<{attempt: Attempt, score: {correct: number, total: number, percentage: number}}>}
     */
    async submitReview(studentId, session) {
      const state = requireState(studentId, session);
      if (state.feedback.size !== state.selections.size) throw new RepasoError('INCOMPLETE_TEST');
      if (!state.saved) {
        const answers = Array.from(state.selections, ([questionId, { order }]) => ({
          questionId, chosen: order[state.feedback.get(questionId).optionIndex],
        }));
        let saved;
        try {
          saved = await attempts.saveAttempt(studentId, {
            kind: 'review', lessonId: null, entry: null, answers,
          });
        } catch (cause) {
          throw new RepasoError('ATTEMPT_SAVE_ERROR', { cause });
        }
        if (saved?.studentId !== studentId || saved.status !== 'finalized' || saved.kind !== 'review' ||
            saved.lessonId !== null || saved.entry !== null || saved.evaluatedAnswers !== answers.length ||
            !Number.isInteger(saved.correctAnswers) || saved.correctAnswers < 0 || saved.correctAnswers > answers.length) {
          throw new RepasoError('ATTEMPT_SAVE_ERROR');
        }
        state.saved = saved;
      }
      const { correctAnswers, evaluatedAnswers } = state.saved;
      return {
        attempt: state.saved,
        score: { correct: correctAnswers, total: evaluatedAnswers, percentage: porcentaje(state.saved) },
      };
    },

    /**
     * Tests de repaso anteriores, del más reciente al más antiguo, con la nota y los fallos
     * resueltos con el catálogo para pintar su «Ver MM:SS».
     * @param {string} studentId
     * @returns {Promise<Array<{id: string, createdAt: string, correctAnswers: number, evaluatedAnswers: number,
     *   percentage: number, lessonIds: string[], failed: Array<{questionId: string, prompt: string, lessonId: string, segmentId: string, reviewLabel: string}>}>>}
     */
    async history(studentId) {
      /** @type {Attempt[]} */
      let intentos;
      try {
        intentos = await attempts.listAttempts(studentId);
      } catch (cause) {
        throw new RepasoError('HISTORY_ERROR', { cause });
      }
      return intentos
        .filter((intento) => intento.studentId === studentId && intento.status === 'finalized' && intento.kind === 'review')
        .map((intento) => ({
          id: intento.id,
          createdAt: intento.createdAt,
          correctAnswers: intento.correctAnswers,
          evaluatedAnswers: intento.evaluatedAnswers,
          percentage: porcentaje(intento),
          lessonIds: [...new Set(intento.answers
            .map(({ questionId }) => findQuestion(questionId)?.lesson.id))]
            .filter((lessonId) => typeof lessonId === 'string'),
          failed: intento.answers
            .filter(({ correct }) => correct === false)
            .flatMap(({ questionId }) => {
              const match = findQuestion(questionId);
              const segment = findSegment(match?.question.segmentId ?? '')?.segment;
              if (!match || !segment) return [];
              return [{
                questionId,
                prompt: match.question.prompt,
                lessonId: match.lesson.id,
                segmentId: match.question.segmentId,
                reviewLabel: `Ver ${secondsToMMSS(segment.start)}`,
              }];
            }),
        }));
    },
  };
}
