import { findSegment, getTestSlots, secondsToMMSS } from '../data/catalog.js';

export { createHttpAttempts } from './attempts.js';

/** @typedef {ReturnType<typeof import('../leccion/index.js').createLessonService>} LessonService */
/** @typedef {import('../leccion/index.js').LessonIds} LessonIds */
/** @typedef {import('../leccion/index.js').TestEntry} TestEntry */
/** @typedef {import('../leccion/index.js').TestTarget} TestTarget */
/** @typedef {import('../data/catalog.js').Question} Question */
/** @typedef {import('./attempts.js').Attempt} Attempt */
/** @typedef {ReturnType<typeof import('./attempts.js').createHttpAttempts>} Attempts */
/** @typedef {{target: TestTarget, questions: Array<{id: string, prompt: string, options: string[]}>}} TestSession */
/** @typedef {{questionId: string, optionIndex: number, correctOptionIndex: number, correct: boolean, explanation: string, reviewLabel: string|null}} Feedback */
/** @typedef {{question: Question, order: number[]}} Selection */
/** @typedef {{attempt: Attempt, passed: boolean, progress: Awaited<ReturnType<LessonService['confirmAndContinue']>>|null}} TestResult */
/** @typedef {{studentId: string, target: TestTarget, selections: Map<string, Selection>, feedback: Map<string, Feedback>,
 * saved?: Attempt, submission?: Promise<TestResult>}} TestState */

const PASS_SCORE = 6;
const errorMessages = {
  TEST_NOT_FOUND: 'El intento de test no está disponible para este alumno.',
  INVALID_ANSWER: 'Elige una opción válida de una pregunta del test.',
  ANSWER_ALREADY_REVIEWED: 'La respuesta ya está corregida.',
  REVIEW_NOT_AVAILABLE: 'Solo se puede repasar una pregunta fallada.',
  INCOMPLETE_TEST: 'Responde todas las preguntas antes de terminar el test.',
  ATTEMPT_SAVE_ERROR: 'No se ha podido guardar el intento. Vuelve a intentarlo.',
};

export class TestError extends Error {
  /** @param {keyof typeof errorMessages} code @param {ErrorOptions} [options] */
  constructor(code, options) {
    super(errorMessages[code], options);
    this.name = 'TestError';
    this.code = code;
  }
}

/** @param {number} count @param {() => number} random */
function shuffleOptions(count, random) {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let last = order.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [order[last], order[other]] = [order[other], order[last]];
  }
  return order;
}

/** @param {{lesson: Pick<LessonService, 'openTest'|'reviewQuestion'|'confirmAndContinue'>, attempts: Attempts, random?: () => number}} dependencies */
export function createTestService({ lesson, attempts, random = Math.random }) {
  /** @type {WeakMap<TestSession, TestState>} */
  const sessions = new WeakMap();

  /** @param {string} studentId @param {TestSession} session */
  function requireState(studentId, session) {
    const state = sessions.get(session);
    if (!state || state.studentId !== studentId) throw new TestError('TEST_NOT_FOUND');
    return state;
  }

  /** @param {TestState} state @returns {Promise<TestResult>} */
  async function finalize(state) {
    const { studentId, target, selections, feedback } = state;
    if (!state.saved) {
      const answers = Array.from(selections, ([questionId, { order }]) => ({
        questionId, chosen: order[feedback.get(questionId).optionIndex],
      }));
      let saved;
      try {
        saved = await attempts.saveAttempt(studentId, {
          kind: 'lesson', lessonId: target.lessonId, entry: target.entry, answers,
        });
      } catch (cause) {
        throw new TestError('ATTEMPT_SAVE_ERROR', { cause });
      }
      if (saved?.studentId !== studentId || saved.status !== 'finalized' || saved.kind !== 'lesson' ||
          saved.lessonId !== target.lessonId || saved.entry !== target.entry || saved.evaluatedAnswers !== answers.length ||
          !Number.isInteger(saved.correctAnswers) || saved.correctAnswers < 0 || saved.correctAnswers > answers.length) {
        throw new TestError('ATTEMPT_SAVE_ERROR');
      }
      state.saved = saved;
    }
    const passed = state.saved.correctAnswers >= PASS_SCORE;
    const progress = passed ? await lesson.confirmAndContinue(studentId, target, 'test_passed') : null;
    return { attempt: state.saved, passed, progress };
  }

  return {
    /** @param {string} studentId @param {LessonIds} ids @param {TestEntry} entry @returns {Promise<TestSession|null>} */
    async startAttempt(studentId, ids, entry) {
      const { target } = await lesson.openTest(studentId, ids, entry);
      if (!target) return null;

      const history = await attempts.listAttempts(studentId).catch(() => null);
      const previous = history?.find((attempt) => attempt.studentId === studentId && attempt.status === 'finalized' &&
        attempt.kind === 'lesson' && attempt.lessonId === target.lessonId);
      const previousIds = new Set(previous?.answers?.map(({ questionId }) => questionId));
      const selections = new Map(getTestSlots(target.lessonId).map((variants) => {
        const alternatives = variants.filter(({ id }) => !previousIds.has(id));
        const candidates = alternatives.length > 0 ? alternatives : variants;
        const question = candidates[Math.floor(random() * candidates.length)];
        return [question.id, { question, order: shuffleOptions(question.options.length, random) }];
      }));
      const questions = Array.from(selections, ([id, { question, order }]) => ({
        id, prompt: question.prompt, options: order.map((index) => question.options[index]),
      }));
      const session = { target: { ...target }, questions };
      sessions.set(session, { studentId, target, selections, feedback: new Map() });
      return session;
    },

    /** @param {string} studentId @param {TestSession} session */
    async getAttempt(studentId, session) {
      const { feedback } = requireState(studentId, session);
      return { ...session, answers: Array.from(feedback.values(), (answer) => ({ ...answer })) };
    },

    /** @param {string} studentId @param {TestSession} session @param {string} questionId @param {number} optionIndex */
    async answerQuestion(studentId, session, questionId, optionIndex) {
      const { selections, feedback } = requireState(studentId, session);
      const selection = selections.get(questionId);
      if (!selection || !Number.isInteger(optionIndex) || selection.order[optionIndex] === undefined) {
        throw new TestError('INVALID_ANSWER');
      }
      const previous = feedback.get(questionId);
      if (previous) {
        if (previous.optionIndex !== optionIndex) throw new TestError('ANSWER_ALREADY_REVIEWED');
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

    /** @param {string} studentId @param {TestSession} session @param {string} questionId */
    async reviewQuestion(studentId, session, questionId) {
      const { target, selections, feedback } = requireState(studentId, session);
      if (feedback.get(questionId)?.correct !== false) throw new TestError('REVIEW_NOT_AVAILABLE');
      return lesson.reviewQuestion(studentId, target, selections.get(questionId).question.segmentId);
    },

    /** @param {string} studentId @param {TestSession} session */
    async submitAttempt(studentId, session) {
      const state = requireState(studentId, session);
      if (state.feedback.size !== state.selections.size) throw new TestError('INCOMPLETE_TEST');
      state.submission ??= finalize(state).catch((error) => {
        delete state.submission;
        throw error;
      });
      return state.submission;
    },
  };
}
