import assert from 'node:assert/strict';
import { test } from 'node:test';
import { course, findQuestion, findSegment, getQuestions, secondsToMMSS } from '../../src/data/catalog.js';
import { MAXIMO_PREGUNTAS, RepasoError, createRepasoService } from '../../src/repaso/index.js';
import { createHttpAttempts } from '../../src/test/index.js';
import { conServidor, crearCliente } from '../cuentas/servidor.mjs';

const studentId = 'alumno-repaso';
const courseId = course.id;
const repasoError = (code) => (error) => error instanceof RepasoError && error.code === code;

/** Transporte de intentos en memoria, como el de las pruebas de Test. */
function crearIntentos({ fallos = {} } = {}) {
  /** @type {any[]} */
  const saved = [];
  const requests = [];
  const attempts = createHttpAttempts(async (alumno, request) => {
    requests.push(request);
    const fallo = fallos[request.method]?.();
    if (fallo) return fallo;
    if (request.method === 'GET') {
      return { status: 200, body: saved.filter((intento) => intento.studentId === alumno) };
    }
    const { answers, ...metadata } = request.body;
    const evaluated = answers.map(({ questionId, chosen }) => ({
      questionId, chosen, correct: chosen === findQuestion(questionId).question.correct,
    }));
    const attempt = {
      ...metadata, id: `intento-${saved.length + 1}`, studentId: alumno, status: 'finalized',
      createdAt: new Date().toISOString(),
      correctAnswers: evaluated.filter(({ correct }) => correct).length,
      evaluatedAnswers: evaluated.length, answers: evaluated,
    };
    saved.unshift(attempt);
    return { status: 201, body: attempt };
  });
  return { attempts, saved, requests };
}

const setup = (opciones) => {
  const { attempts, saved, requests } = crearIntentos(opciones);
  return { repaso: createRepasoService({ attempts, random: () => 0 }), attempts, saved, requests };
};

/** Responde una tarjeta del test eligiendo la opción correcta o la siguiente (fallo). */
async function responder(repaso, session, card, correcto, alumno = studentId) {
  const { question } = findQuestion(card.id);
  const chosen = correcto ? question.correct : (question.correct + 1) % question.options.length;
  const optionIndex = card.options.indexOf(question.options[chosen]);
  const feedback = await repaso.answerReview(alumno, session, card.id, optionIndex);
  assert.equal(feedback.correct, correcto);
  assert.equal(feedback.correctOptionIndex, card.options.indexOf(question.options[question.correct]));
  return feedback;
}

/** Un intento de lección con las preguntas indicadas como falladas. */
function intentoDeLeccion(id, respuestas) {
  return {
    id, studentId, kind: 'lesson', lessonId: '1.2', entry: 'after_video', status: 'finalized',
    createdAt: new Date().toISOString(), correctAnswers: 8 - respuestas.length, evaluatedAnswers: 8,
    answers: respuestas.map((questionId) => ({ questionId, chosen: 0, correct: false })),
  };
}

test('listLessons ofrece las lecciones con banco, en orden de temario y sin la 1.1', async () => {
  const { repaso } = await setup();
  const lecciones = await repaso.listLessons(studentId);

  assert.equal(lecciones.length, 14, 'el banco empieza en la 1.2');
  assert.equal(lecciones[0].lessonId, '1.2');
  assert.equal(lecciones.at(-1).lessonId, '4.3');
  assert.ok(lecciones.every(({ total }) => total >= 24 && total <= 30));
  assert.deepEqual(lecciones[0], {
    lessonId: '1.2', title: course.modules[0].lessons[1].title,
    moduleId: course.modules[0].id, moduleTitle: course.modules[0].title, total: 30,
  });
});

test('genera el test con las preguntas del banco de las lecciones elegidas', async () => {
  const { repaso } = await setup();
  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2', '2.1'], count: 10 });

  assert.equal(session.kind, 'review');
  assert.deepEqual(session.lessonIds, ['1.2', '2.1']);
  assert.equal(session.questions.length, 10);
  const ids = new Set(session.questions.map(({ id }) => id));
  assert.equal(ids.size, 10, 'sin preguntas repetidas');
  const banco = new Set(['1.2', '2.1'].flatMap((lessonId) => getQuestions(lessonId).map(({ id }) => id)));
  assert.ok([...ids].every((id) => banco.has(id)), 'todas del banco elegido');
  assert.ok(session.questions.every(({ prompt, options }) => prompt.length > 0 && options.length === 4));

  // Las lecciones repetidas se deducen y el generador no depende de la inscripción.
  const repetida = await repaso.startReview(studentId, { courseId, lessonIds: ['2.1', '2.1'], count: 5 });
  assert.deepEqual(repetida.lessonIds, ['2.1']);
  assert.equal(repetida.questions.length, 5);
});

test('las preguntas falladas van primero, del fallo más reciente al más antiguo', async () => {
  const { repaso, saved } = await setup();
  const banco = getQuestions('1.2');
  const [reciente, media, antigua] = banco.slice(0, 3).map(({ id }) => id);
  saved.unshift(
    intentoDeLeccion('fallo-2', [reciente]),
    intentoDeLeccion('fallo-1', [media, antigua]),
  );

  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: MAXIMO_PREGUNTAS });
  assert.deepEqual(session.questions.slice(0, 3).map(({ id }) => id), [reciente, media, antigua]);
  assert.equal(session.questions.length, getQuestions('1.2').length, 'si pide más de lo que hay, sale el banco entero');

  // Solo se prioriza lo del banco elegido: un fallo de otra lección no entra.
  saved.unshift(intentoDeLeccion('fallo-3', [getQuestions('2.1')[0].id]));
  const otras = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: 3 });
  assert.ok(otras.questions.every(({ id }) => getQuestions('1.2').some(({ id: bancoId }) => bancoId === id)));
});

test('rechaza curso, lecciones y número de preguntas que no valen', async () => {
  const { repaso } = await setup();

  await assert.rejects(() => repaso.startReview(studentId, { courseId: 'otro-curso', lessonIds: ['1.2'], count: 10 }), repasoError('COURSE_NOT_FOUND'));
  await assert.rejects(() => repaso.startReview(studentId, { courseId, lessonIds: [], count: 10 }), repasoError('LESSON_NOT_FOUND'));
  await assert.rejects(() => repaso.startReview(studentId, { courseId, lessonIds: ['9.9'], count: 10 }), repasoError('LESSON_NOT_FOUND'));
  await assert.rejects(() => repaso.startReview(studentId, { courseId, lessonIds: ['1.1'], count: 10 }), repasoError('NO_QUESTIONS'));
  await assert.rejects(() => repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: 0 }), repasoError('INVALID_COUNT'));
  await assert.rejects(() => repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: MAXIMO_PREGUNTAS + 1 }), repasoError('INVALID_COUNT'));
  await assert.rejects(() => repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: 2.5 }), repasoError('INVALID_COUNT'));
});

test('corrige con explicación y «Ver MM:SS» en los fallos', async () => {
  const { repaso } = await setup();
  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: 4 });

  const bien = await responder(repaso, session, session.questions[0], true);
  assert.equal(bien.reviewLabel, null, 'el acierto no lleva enlace');

  const mal = await responder(repaso, session, session.questions[1], false);
  assert.match(mal.reviewLabel, /^Ver \d{1,2}:\d{2}$/);
  assert.ok(mal.explanation.length > 0);

  assert.deepEqual(await repaso.answerReview(studentId, session, session.questions[1].id, mal.optionIndex), mal, 'repetir devuelve la misma corrección');
  await assert.rejects(() => repaso.answerReview(studentId, session, session.questions[1].id, (mal.optionIndex + 1) % 4), repasoError('ANSWER_ALREADY_REVIEWED'));
  await assert.rejects(() => repaso.answerReview(studentId, session, session.questions[1].id, -1), repasoError('INVALID_ANSWER'));
  await assert.rejects(() => repaso.answerReview(studentId, session, session.questions[1].id, 4), repasoError('INVALID_ANSWER'));
  await assert.rejects(() => repaso.answerReview(studentId, session, 'no-existe', 0), repasoError('INVALID_ANSWER'));
});

test('repasar un fallo lleva al tramo que lo explica, en su lección', async () => {
  const { repaso } = await setup();
  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2', '2.1'], count: 6 });

  await assert.rejects(() => repaso.reviewQuestion(studentId, session, session.questions[0].id), repasoError('REVIEW_NOT_AVAILABLE'));

  const tarjeta = session.questions[1];
  const { question, lesson } = findQuestion(tarjeta.id);
  const { segment } = findSegment(question.segmentId);
  await responder(repaso, session, tarjeta, false);
  const destino = await repaso.reviewQuestion(studentId, session, tarjeta.id);
  assert.deepEqual(destino, {
    courseId, lessonId: lesson.id, mode: 'video',
    positionSeconds: segment.start, segmentTitle: segment.title,
  });
});

test('el test se guarda una sola vez y devuelve la nota', async () => {
  const { repaso, requests } = await setup();
  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: 4 });

  await assert.rejects(() => repaso.submitReview(studentId, session), repasoError('INCOMPLETE_TEST'));

  for (const [index, card] of session.questions.entries()) {
    await responder(repaso, session, card, index % 2 === 0);
  }
  const { attempt, score } = await repaso.submitReview(studentId, session);
  assert.equal(attempt.kind, 'review');
  assert.equal(attempt.lessonId, null);
  assert.equal(attempt.entry, null);
  assert.deepEqual(score, { correct: 2, total: 4, percentage: 50 });

  const otraVez = await repaso.submitReview(studentId, session);
  assert.equal(otraVez.attempt.id, attempt.id, 'mismo intento');
  assert.equal(requests.filter(({ method }) => method === 'POST').length, 1, 'un solo envío');

  await assert.rejects(() => repaso.answerReview(studentId, { ...session }, '1.2-q1', 0), repasoError('SESSION_NOT_FOUND'));
});

test('el historial muestra los repasos con su nota y los fallos con su minuto', async () => {
  const { repaso, saved } = await setup();
  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2', '2.1'], count: 5 });
  const fallada = session.questions[0];
  for (const [index, card] of session.questions.entries()) {
    await responder(repaso, session, card, index !== 0);
  }
  await repaso.submitReview(studentId, session);

  saved.unshift(intentoDeLeccion('leccion-1', [getQuestions('1.2')[0].id]));
  const historial = await repaso.history(studentId);
  assert.equal(historial.length, 1, 'solo los repasos, no los tests de lección');
  const [entrada] = historial;
  assert.equal(entrada.correctAnswers, 4);
  assert.equal(entrada.evaluatedAnswers, 5);
  assert.equal(entrada.percentage, 80);
  assert.ok(entrada.lessonIds.includes('1.2'));
  const { question } = findQuestion(fallada.id);
  const { segment } = findSegment(question.segmentId);
  assert.deepEqual(entrada.failed, [{
    questionId: fallada.id,
    prompt: question.prompt,
    lessonId: '1.2',
    segmentId: question.segmentId,
    reviewLabel: `Ver ${secondsToMMSS(segment.start)}`,
  }]);
});

test('si el historial falla, history avisa y el generador sigue', async () => {
  const { repaso } = await setup({ fallos: { GET: () => ({ status: 500, body: { code: 'INTERNAL_ERROR', message: 'ups' } }) } });

  await assert.rejects(() => repaso.history(studentId), repasoError('HISTORY_ERROR'));
  const session = await repaso.startReview(studentId, { courseId, lessonIds: ['1.2'], count: 4 });
  assert.equal(session.questions.length, 4, 'sin historial genera igual');
});

test('guarda y lee el repaso contra la API real', async (t) => {
  const { request } = await conServidor(t);
  const registro = { usuario: 'repaso-prueba', contraseña: 'secreta-repaso', nombre: 'Ángela Repaso' };
  const sesion = (await request('POST', '/registro', { body: registro })).body;
  const repaso = createRepasoService({ attempts: crearCliente(request, sesion).attempts });

  const session = await repaso.startReview(sesion.studentId, { courseId, lessonIds: ['1.2'], count: 8 });
  assert.equal(session.questions.length, 8);
  for (const [index, card] of session.questions.entries()) {
    await responder(repaso, session, card, index >= 5, sesion.studentId);
  }
  const { attempt, score } = await repaso.submitReview(sesion.studentId, session);
  assert.equal(attempt.kind, 'review');
  assert.deepEqual(score, { correct: 3, total: 8, percentage: 38 });

  const historial = await repaso.history(sesion.studentId);
  assert.equal(historial.length, 1);
  assert.equal(historial[0].id, attempt.id);
  assert.equal(historial[0].failed.length, 5);
  assert.ok(historial[0].failed.every(({ reviewLabel }) => /^Ver \d{1,2}:\d{2}$/.test(reviewLabel)));
  assert.ok(historial[0].lessonIds.length > 0);

  // El historial es por alumno.
  const otro = (await request('POST', '/registro', { body: { ...registro, usuario: 'repaso-otro' } })).body;
  const repasoOtro = createRepasoService({ attempts: crearCliente(request, otro).attempts });
  assert.deepEqual(await repasoOtro.history(otro.studentId), []);
});
