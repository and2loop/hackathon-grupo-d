import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { course, findQuestion, findSegment, getTestSlots, secondsToMMSS } from '../../src/data/catalog.js';
import { createLessonService } from '../../src/leccion/index.js';
import { createAsyncStorageProfileStore, createProfileService } from '../../src/perfil/index.js';
import { createHttpAttempts, createTestService, TestError } from '../../src/test/index.js';

const studentId = 'alumno-test';
const ids = { courseId: course.id, lessonId: '1.2' };
const intro = { ...ids, lessonId: '1.1' };
const testError = (code) => (error) => error instanceof TestError && error.code === code;
const unauthorized = { code: 'UNAUTHORIZED', message: 'Vuelve a entrar con tu cuenta para continuar.' };

async function setup({ errors = {} } = {}) {
  const data = new Map();
  const storage = {
    async getItem(key) { return data.get(key) ?? null; },
    async setItem(key, value) { data.set(key, value); },
    async removeItem(key) { data.delete(key); },
  };
  const courses = createCoursesService(createAsyncStorageProgressStore(storage));
  const lesson = createLessonService(courses);
  const requests = [];
  const saved = [];
  const attempts = createHttpAttempts(async (studentId, request) => {
    requests.push(request);
    assert.equal(request.path, '/intentos');
    const failure = errors[request.method]?.();
    if (failure) return failure;
    if (request.method === 'GET') {
      return { status: 200, body: saved.filter((attempt) => attempt.studentId === studentId), etag: null };
    }
    const { answers, ...metadata } = request.body;
    const evaluated = answers.map(({ questionId, chosen }) => ({
      questionId, chosen, correct: chosen === findQuestion(questionId).question.correct,
    }));
    const attempt = {
      ...metadata, id: `intento-${saved.length + 1}`, studentId, status: 'finalized', createdAt: new Date().toISOString(),
      correctAnswers: evaluated.filter(({ correct }) => correct).length,
      evaluatedAnswers: evaluated.length, answers: evaluated,
    };
    saved.unshift(attempt);
    return { status: 201, body: attempt, etag: null };
  });
  const assessment = createTestService({ lesson, attempts, random: () => 0 });
  const profile = createProfileService({ courses, profileStore: createAsyncStorageProfileStore(storage), assessments: attempts });
  await courses.enrollCourse(studentId, ids.courseId);
  return { lesson, attempts, assessment, profile, requests, saved };
}

async function completeIntro(lesson) {
  await lesson.finishVideo(studentId, intro);
  await lesson.confirmAndContinue(studentId, intro, 'video_finished');
}

async function answer(assessment, session, card, correct) {
  const { question } = findQuestion(card.id);
  const chosen = correct ? question.correct : (question.correct + 1) % question.options.length;
  const optionIndex = card.options.indexOf(question.options[chosen]);
  const feedback = await assessment.answerQuestion(studentId, session, card.id, optionIndex);
  assert.equal(feedback.correct, correct);
  assert.equal(feedback.correctOptionIndex, card.options.indexOf(question.options[question.correct]));
  return { chosen, feedback };
}

test('el test ofrece ocho claves, baraja las opciones y retoma el mismo intento tras repasar un fallo', async () => {
  const { assessment, lesson, attempts, requests } = await setup();
  assert.equal(await assessment.startAttempt(studentId, intro, 'before_video'), null);
  assert.deepEqual(requests, []);

  assert.deepEqual(await attempts.listAttempts(studentId), []);
  const session = await assessment.startAttempt(studentId, ids, 'before_video');
  const slots = getTestSlots(ids.lessonId);
  assert.deepEqual(session.questions.map(({ id }) => id), slots.map(([question]) => question.id));
  const card = session.questions[0];
  const { question } = findQuestion(card.id);
  assert.deepEqual(card.options, [...question.options.slice(1), question.options[0]]);
  assert.equal(Object.hasOwn(card, 'correct'), false);
  await assert.rejects(assessment.getAttempt('otro-alumno', session), testError('TEST_NOT_FOUND'));
  await assert.rejects(assessment.reviewQuestion(studentId, session, card.id), testError('REVIEW_NOT_AVAILABLE'));
  await assert.rejects(assessment.answerQuestion(studentId, session, card.id, 4), testError('INVALID_ANSWER'));

  const { feedback } = await answer(assessment, session, card, false);
  const { segment } = findSegment(question.segmentId);
  assert.equal(feedback.reviewLabel, `Ver ${secondsToMMSS(segment.start)}`);
  assert.equal(feedback.explanation, question.explanation);
  const target = await assessment.reviewQuestion(studentId, session, card.id);
  assert.equal(target.segmentTitle, segment.title);
  assert.equal((await lesson.loadLesson(studentId, target)).positionSeconds, segment.start);
  assert.deepEqual(await assessment.getAttempt(studentId, session), { ...session, answers: [feedback] });
  await assert.rejects(assessment.submitAttempt(studentId, session), testError('INCOMPLETE_TEST'));
  assert.equal(requests.some(({ method }) => method === 'POST'), false);
});

test('guarda el suspenso y el aprobado con índices del catálogo y ofrece el historial a Perfil', async () => {
  const { assessment, lesson, attempts, profile, requests, saved } = await setup();
  await completeIntro(lesson);
  const { test: action } = await lesson.finishVideo(studentId, ids);
  const first = await assessment.startAttempt(studentId, action.target, action.target.entry);
  const answers = [];
  for (const [index, card] of first.questions.entries()) {
    const { chosen } = await answer(assessment, first, card, index < 5);
    answers.push({ questionId: card.id, chosen });
  }
  assert.deepEqual(await assessment.submitAttempt(studentId, first), {
    attempt: saved[0], passed: false, progress: null,
  });
  assert.equal(saved[0].correctAnswers, 5);
  assert.equal((await lesson.loadLesson(studentId, ids)).lesson.status, 'in_progress');
  assert.deepEqual(requests.at(-1), {
    method: 'POST', path: '/intentos', body: { kind: 'lesson', lessonId: ids.lessonId, entry: 'after_video', answers },
  });

  const second = await assessment.startAttempt(studentId, ids, 'before_video');
  const slots = getTestSlots(ids.lessonId);
  assert.deepEqual(second.questions.map(({ id }) => id), slots.map(([, question]) => question.id));
  for (const [index, card] of second.questions.entries()) {
    await answer(assessment, second, card, index < 6);
  }
  const [result, repeated] = await Promise.all([
    assessment.submitAttempt(studentId, second), assessment.submitAttempt(studentId, second),
  ]);
  assert.deepEqual(repeated, result);
  assert.equal(result.attempt.correctAnswers, 6);
  assert.equal(result.attempt.entry, 'before_video');
  assert.equal(result.passed, true);
  assert.deepEqual(result.progress.nextTarget, { ...ids, lessonId: '2.1' });
  assert.deepEqual(await attempts.listAttempts(studentId), saved);
  assert.deepEqual(requests.at(-1), { method: 'GET', path: '/intentos' });
  assert.equal(requests.filter(({ method }) => method === 'POST').length, 2);
  const { summary } = await profile.getProfile(studentId);
  assert.deepEqual(summary.accuracy, {
    status: 'available', correctAnswers: 11, evaluatedAnswers: 16, percentage: 69, message: null,
  });
});

test('si el guardado falla no avanza y si falla el progreso reintenta sin enviar otro intento guardado', async () => {
  let saveCalls = 0;
  const { lesson, attempts, saved } = await setup({
    errors: { POST: () => ++saveCalls === 1 ? { status: 401, body: unauthorized, etag: null } : null },
  });
  await completeIntro(lesson);
  let progressCalls = 0;
  const assessment = createTestService({
    lesson: {
      ...lesson,
      async confirmAndContinue(...args) {
        if (++progressCalls === 1) throw new Error('Fallo al guardar el progreso');
        return lesson.confirmAndContinue(...args);
      },
    },
    attempts,
    random: () => 0,
  });
  const session = await assessment.startAttempt(studentId, ids, 'before_video');
  for (const card of session.questions) await answer(assessment, session, card, true);
  await assert.rejects(assessment.submitAttempt(studentId, session), (error) => {
    assert.ok(testError('ATTEMPT_SAVE_ERROR')(error));
    assert.equal(error.cause.code, unauthorized.code);
    assert.equal(error.cause.message, unauthorized.message);
    return true;
  });
  assert.equal(progressCalls, 0);
  assert.equal(saved.length, 0);
  assert.equal((await lesson.loadLesson(studentId, ids)).lesson.status, 'pending');
  await assert.rejects(assessment.submitAttempt(studentId, session), /Fallo al guardar el progreso/);
  assert.equal((await lesson.loadLesson(studentId, ids)).lesson.status, 'pending');
  assert.equal((await assessment.submitAttempt(studentId, session)).progress.nextLessonId, '2.1');
  assert.equal(saveCalls, 2);
  assert.equal(saved.length, 1);
});

test('una respuesta HTTP de error al leer intentos conserva el error y Perfil lo refleja', async () => {
  const { attempts, assessment, profile } = await setup({
    errors: { GET: () => ({ status: 401, body: unauthorized, etag: null }) },
  });
  await assert.rejects(attempts.listAttempts(studentId), unauthorized);
  const { summary } = await profile.getProfile(studentId);
  assert.equal(summary.accuracy.status, 'error');
  assert.equal(summary.accuracy.code, 'ASSESSMENTS_ERROR');
  assert.equal(summary.accuracy.percentage, null);
  assert.equal((await assessment.startAttempt(studentId, ids, 'before_video')).questions.length, 8);
});
