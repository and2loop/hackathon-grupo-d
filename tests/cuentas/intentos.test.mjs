import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findQuestion, findSegment, getQuestions, getTestSlots, secondsToMMSS } from '../../src/data/catalog.js';
import { createTestService } from '../../src/test/index.js';
import { conServidor, crearCliente } from './servidor.mjs';

const courseId = 'java-desde-0';
const lessonId = '1.2';
const ids = { courseId, lessonId };
const credenciales = { usuario: 'prueba-intentos', contraseña: 'contraseña temporal' };

async function registrar(request, datos = credenciales) {
  const response = await request('POST', '/registro', { body: { ...datos, nombre: 'Alumno de prueba' } });
  assert.equal(response.status, 201);
  return response.body;
}

function respuesta(pregunta, acierto) {
  return { questionId: pregunta.id, chosen: acierto ? pregunta.correct : (pregunta.correct + 1) % pregunta.options.length };
}

function entregaLeccion() {
  return {
    kind: 'lesson', lessonId, entry: 'before_video',
    answers: getTestSlots(lessonId).map(([pregunta], indice) => respuesta(pregunta, indice >= 2)),
  };
}

function entregaRepaso(...answers) {
  return { kind: 'review', lessonId: null, entry: null, answers };
}

function recuentos(db) {
  return db.prepare('SELECT dia, lessonId, segmentId, tipo, cuenta FROM recuentos ORDER BY dia, lessonId, segmentId')
    .all().map((row) => ({ ...row }));
}

function totalFallos(db) {
  return recuentos(db).reduce((total, { cuenta }) => total + cuenta, 0);
}

async function hacerTest(cliente, studentId, aciertos) {
  const test = createTestService({ lesson: cliente.lesson, attempts: cliente.attempts, random: () => 0 });
  const session = await test.startAttempt(studentId, ids, 'before_video');
  assert.equal(session.questions.length, 8);
  const elegidas = [];
  for (const [indice, pregunta] of session.questions.entries()) {
    const { question } = findQuestion(pregunta.id);
    assert.notDeepEqual(pregunta.options, question.options);
    const respuestaEsperada = respuesta(question, indice < aciertos);
    const opcionVisible = pregunta.options.indexOf(question.options[respuestaEsperada.chosen]);
    const feedback = await test.answerQuestion(studentId, session, pregunta.id, opcionVisible);
    assert.equal(feedback.correct, indice < aciertos);
    elegidas.push({ ...respuestaEsperada, correct: indice < aciertos });
  }
  return { test, session, elegidas };
}

test('Test envía índices del catálogo, suma dos fallos con 6/8 y con 5/8 conserva la lección pendiente', async (t) => {
  const { request, db } = await conServidor(t);
  for (const aciertos of [6, 5]) {
    const sesion = await registrar(request, { ...credenciales, usuario: 'prueba-' + aciertos });
    const { studentId } = sesion;
    const cliente = crearCliente(request, sesion);
    await cliente.courses.enrollCourse(studentId, courseId);
    const primera = { courseId, lessonId: '1.1' };
    await assert.rejects(cliente.lesson.confirmAndContinue(studentId, primera, 'test_passed'), { code: 'INVALID_CONFIRMATION' });
    await cliente.lesson.finishVideo(studentId, primera);
    await cliente.lesson.confirmAndContinue(studentId, primera, 'video_finished');
    await cliente.lesson.savePosition(studentId, { ...ids, mode: 'video', positionSeconds: 22 });

    const antes = totalFallos(db);
    const { test, session, elegidas } = await hacerTest(cliente, studentId, aciertos);
    const resultado = await test.submitAttempt(studentId, session);
    assert.equal(resultado.attempt.correctAnswers, aciertos);
    assert.equal(resultado.attempt.evaluatedAnswers, 8);
    assert.deepEqual(resultado.attempt.answers, elegidas);
    assert.equal(totalFallos(db) - antes, 8 - aciertos);

    const aprobado = aciertos === 6;
    assert.equal(resultado.passed, aprobado);
    if (aprobado) assert.equal(resultado.progress.nextTarget.lessonId, '2.1');
    else assert.equal(resultado.progress, null);
    const avance = await cliente.progressStore.read(studentId, courseId);
    assert.deepEqual(avance.completedLessonIds, aprobado ? ['1.1', '1.2'] : ['1.1']);
    assert.equal((await cliente.home.continueCourse(studentId, courseId)).lessonId, aprobado ? '2.1' : '1.2');
  }
});

test('tras el vídeo se puede revisar el tramo, retomar el test y consultar la nota en Perfil', async (t) => {
  const { request, db } = await conServidor(t);
  const cuenta = await registrar(request);
  const { studentId } = cuenta;
  const cliente = crearCliente(request, cuenta);
  await cliente.courses.enrollCourse(studentId, courseId);
  const fin = await cliente.lesson.finishVideo(studentId, ids);
  assert.equal(fin.canConfirm, false);
  assert.deepEqual(fin.test, { available: true, count: 8, target: { ...ids, screen: 'test', entry: 'after_video' } });

  const test = createTestService({ lesson: cliente.lesson, attempts: cliente.attempts, random: () => 0 });
  const session = await test.startAttempt(studentId, fin.test.target, fin.test.target.entry);
  const [primera, ...resto] = session.questions;
  const { question } = findQuestion(primera.id);
  const { segment } = findSegment(question.segmentId);
  const elegida = respuesta(question, false);
  const feedback = await test.answerQuestion(studentId, session, primera.id,
    primera.options.indexOf(question.options[elegida.chosen]));
  assert.equal(feedback.reviewLabel, `Ver ${secondsToMMSS(segment.start)}`);
  const destino = await test.reviewQuestion(studentId, session, primera.id);
  const ficha = await cliente.lesson.loadLesson(studentId, destino);
  assert.equal(ficha.positionSeconds, segment.start);
  assert.deepEqual(await test.getAttempt(studentId, session), { ...session, answers: [feedback] });
  assert.deepEqual(await cliente.attempts.listAttempts(studentId), []);

  for (const tarjeta of resto) {
    const { question } = findQuestion(tarjeta.id);
    await test.answerQuestion(studentId, session, tarjeta.id, tarjeta.options.indexOf(question.options[question.correct]));
  }
  const { attempt, passed, progress } = await test.submitAttempt(studentId, session);
  assert.equal(attempt.entry, 'after_video');
  assert.deepEqual(attempt.answers[0], { ...elegida, correct: false });
  assert.equal(attempt.correctAnswers, 7);
  assert.equal(passed, true);
  assert.equal(progress.nextTarget.lessonId, '2.1');
  assert.deepEqual(await cliente.attempts.listAttempts(studentId), [attempt]);
  assert.equal((await cliente.profile.getProfile(studentId)).summary.accuracy.percentage, 88);
  assert.deepEqual(recuentos(db), [{
    dia: attempt.createdAt.slice(0, 10), lessonId, segmentId: segment.id, tipo: 'fallo', cuenta: 1,
  }]);
});

test('la API rechaza entregas inválidas sin escribir y asigna la identidad y la nota en el servidor', async (t) => {
  const { request, db } = await conServidor(t);
  const sesion = await registrar(request);
  const intento = entregaLeccion();
  const { answers } = intento;
  const [, otraVariante] = getTestSlots(lessonId)[1];
  const [otraLeccion] = getTestSlots('2.1')[0];
  const conPrimera = (primera) => ({ ...intento, answers: [primera, ...answers.slice(1)] });
  assert.equal((await request('POST', '/intentos', { body: intento })).status, 401);

  for (const [body, code] of [
    [conPrimera({ questionId: 'no-existe', chosen: 0 }), 'INVALID_ATTEMPT_ANSWER'],
    [conPrimera({ ...answers[0], chosen: 100 }), 'INVALID_ATTEMPT_ANSWER'],
    [conPrimera({ ...answers[0], chosen: 0.5 }), 'INVALID_ATTEMPT_ANSWER'],
    [conPrimera(answers[1]), 'INVALID_ATTEMPT_ANSWER'],
    [conPrimera(respuesta(otraVariante, true)), 'INVALID_ATTEMPT'],
    [conPrimera(respuesta(otraLeccion, true)), 'INVALID_ATTEMPT'],
    [{ ...intento, answers: answers.slice(1) }, 'INVALID_ATTEMPT'],
    [{ ...intento, entry: null }, 'INVALID_ATTEMPT'],
    [{ ...intento, lessonId: '1.1' }, 'INVALID_ATTEMPT'],
    [{ ...entregaRepaso(...answers), lessonId }, 'INVALID_ATTEMPT'],
    [{ ...entregaRepaso(...answers), entry: 'after_video' }, 'INVALID_ATTEMPT'],
    [entregaRepaso(), 'INVALID_ATTEMPT_ANSWER'],
  ]) {
    const response = await request('POST', '/intentos', { token: sesion.token, body });
    assert.equal(response.status, 400);
    assert.equal(response.body.code, code);
    assert.equal(typeof response.body.message, 'string');
  }
  assert.deepEqual((await request('GET', '/intentos', sesion)).body, []);
  assert.deepEqual(recuentos(db), []);

  const response = await request('POST', '/intentos', {
    token: sesion.token,
    body: {
      ...intento, id: 'impostor', studentId: 'otro', status: 'in_progress', correctAnswers: 8,
      createdAt: '2000-01-01T00:00:00.000Z', evaluatedAnswers: 100,
      answers: answers.map((answer) => ({ ...answer, correct: true })),
    },
  });
  assert.equal(response.status, 201);
  const guardado = response.body;
  assert.notEqual(guardado.id, 'impostor');
  assert.equal(guardado.studentId, sesion.studentId);
  assert.equal(guardado.status, 'finalized');
  assert.notEqual(guardado.createdAt, '2000-01-01T00:00:00.000Z');
  assert.equal(new Date(guardado.createdAt).toISOString(), guardado.createdAt);
  assert.equal(guardado.correctAnswers, 6);
  assert.equal(guardado.evaluatedAnswers, 8);
  assert.deepEqual(guardado.answers, answers.map((answer, indice) => ({ ...answer, correct: indice >= 2 })));
});

test('el repaso mezcla lecciones y variantes y agrupa sus fallos por tramo en una tabla sin identidad', async (t) => {
  const { request, db } = await conServidor(t);
  const sesion = await registrar(request);
  const [primera, segunda] = getTestSlots('1.2')[0];
  const exclusiva = getQuestions('2.1').find(({ testSlot }) => testSlot === null);
  const [correcta] = getTestSlots('2.1')[7];
  assert.equal(primera.segmentId, segunda.segmentId);
  const body = entregaRepaso(respuesta(primera, false), respuesta(segunda, false),
    respuesta(exclusiva, false), respuesta(correcta, true));

  const response = await request('POST', '/intentos', { token: sesion.token, body });
  assert.equal(response.status, 201);
  assert.equal(response.body.lessonId, null);
  assert.equal(response.body.entry, null);
  assert.equal(response.body.correctAnswers, 1);
  assert.equal(response.body.evaluatedAnswers, 4);
  assert.deepEqual(response.body.answers.map(({ questionId }) => findQuestion(questionId).lesson.id),
    ['1.2', '1.2', '2.1', '2.1']);
  const dia = response.body.createdAt.slice(0, 10);
  assert.deepEqual(recuentos(db), [
    { dia, lessonId: '1.2', segmentId: primera.segmentId, tipo: 'fallo', cuenta: 2 },
    { dia, lessonId: '2.1', segmentId: exclusiva.segmentId, tipo: 'fallo', cuenta: 1 },
  ]);
  assert.deepEqual(db.prepare('PRAGMA table_info(recuentos)').all().map(({ name }) => name),
    ['dia', 'lessonId', 'segmentId', 'tipo', 'cuenta']);
});

test('el historial reabre ordenado y filtrado, alimenta Perfil y queda aislado tras borrar ajustes', async (t) => {
  const api = await conServidor(t);
  const { request } = api;
  const a = await registrar(request);
  const { studentId } = a;
  const cliente = crearCliente(request, a);
  await cliente.courses.enrollCourse(studentId, courseId);
  await cliente.lesson.savePosition(studentId, { ...ids, mode: 'video', positionSeconds: 42 });
  await cliente.profile.setNotifications(studentId, true);
  assert.deepEqual(await cliente.attempts.listAttempts(studentId), []);
  const primero = await cliente.attempts.saveAttempt(studentId, entregaLeccion());
  const [pregunta] = getTestSlots('2.1')[0];
  const segundo = await cliente.attempts.saveAttempt(studentId, entregaRepaso(respuesta(pregunta, false)));
  // Dos intentos con la misma fecha conservan el orden de inserción.
  api.db.prepare('UPDATE intentos SET createdAt = ?').run(primero.createdAt);
  segundo.createdAt = primero.createdAt;
  api.reopen();

  const sesion = await request('POST', '/login', { body: credenciales });
  assert.equal(sesion.status, 200);
  const clienteNuevo = crearCliente(request, sesion.body);
  assert.deepEqual(await clienteNuevo.attempts.listAttempts(studentId), [segundo, primero]);
  assert.deepEqual((await request('GET', '/intentos?lessonId=1.2', sesion.body)).body, [primero]);
  assert.deepEqual((await request('GET', '/intentos?lessonId=2.1', sesion.body)).body, []);
  assert.equal((await clienteNuevo.profile.getProfile(studentId)).summary.accuracy.percentage, 67);
  const privacidad = await clienteNuevo.profile.getPrivacy(studentId);
  assert.match(privacidad.data.find(({ id }) => id === 'assessments').storage, /SQLite de la API de 480 Academy/);

  const b = await registrar(request, { ...credenciales, usuario: 'otra-cuenta' });
  assert.equal((await request('GET', '/intentos')).status, 401);
  assert.deepEqual((await request('GET', '/intentos?studentId=' + studentId, b)).body, []);
  assert.deepEqual((await request('GET', '/intentos?lessonId=1.2', b)).body, []);
  assert.equal((await request('DELETE', '/perfil', sesion.body)).body, true);
  assert.equal((await request('DELETE', '/perfil', sesion.body)).body, false);
  assert.deepEqual(await clienteNuevo.attempts.listAttempts(studentId), [segundo, primero]);
  assert.equal((await clienteNuevo.home.continueCourse(studentId, courseId)).positionSeconds, 42);
});

test('si falla un recuento se revierte toda la escritura y dos intentos concurrentes suman sus fallos', async (t) => {
  const { request, db } = await conServidor(t);
  const sesion = await registrar(request);
  const [primera] = getTestSlots('1.2')[0];
  const [segunda] = getTestSlots('2.1')[0];
  const body = entregaRepaso(respuesta(primera, false), respuesta(segunda, false));
  db.exec(`
    CREATE TRIGGER fallo_controlado BEFORE INSERT ON recuentos WHEN NEW.lessonId = '2.1'
    BEGIN SELECT RAISE(ABORT, 'Fallo controlado'); END
  `);
  const enviar = () => request('POST', '/intentos', { token: sesion.token, body });
  const fallido = await enviar();
  assert.equal(fallido.status, 500);
  assert.equal(fallido.body.code, 'INTERNAL_ERROR');
  assert.deepEqual(recuentos(db), []);
  assert.deepEqual((await request('GET', '/intentos', sesion)).body, []);

  db.exec('DROP TRIGGER fallo_controlado');
  const [uno, dos] = await Promise.all([enviar(), enviar()]);
  assert.equal(uno.status, 201);
  assert.equal(dos.status, 201);
  assert.notEqual(uno.body.id, dos.body.id);
  assert.equal((await request('GET', '/intentos', sesion)).body.length, 2);
  assert.equal(totalFallos(db), 4);
  assert.equal(recuentos(db).filter(({ lessonId }) => lessonId === '1.2').reduce((total, row) => total + row.cuenta, 0), 2);
});

test('reintentar la confirmación del progreso no guarda otro intento ni suma otros fallos', async (t) => {
  const { request, db } = await conServidor(t);
  const sesion = await registrar(request);
  const { studentId } = sesion;
  const cliente = crearCliente(request, sesion);
  await cliente.courses.enrollCourse(studentId, courseId);
  const { test, session } = await hacerTest(cliente, studentId, 6);
  db.exec(`
    CREATE TRIGGER fallo_progreso BEFORE UPDATE ON progreso
    BEGIN SELECT RAISE(ABORT, 'Fallo controlado'); END
  `);
  await assert.rejects(test.submitAttempt(studentId, session), { code: 'STORAGE_ERROR' });
  const guardados = await cliente.attempts.listAttempts(studentId);
  assert.equal(guardados.length, 1);
  assert.equal(totalFallos(db), 2);
  assert.deepEqual((await cliente.progressStore.read(studentId, courseId)).completedLessonIds, []);

  db.exec('DROP TRIGGER fallo_progreso');
  const resultado = await test.submitAttempt(studentId, session);
  assert.equal(resultado.passed, true);
  assert.equal(resultado.attempt.id, guardados[0].id);
  assert.deepEqual(await cliente.attempts.listAttempts(studentId), guardados);
  assert.equal(totalFallos(db), 2);
  assert.deepEqual((await cliente.progressStore.read(studentId, courseId)).completedLessonIds, ['1.2']);
});
