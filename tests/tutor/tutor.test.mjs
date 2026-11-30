import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCoursesService, createAsyncStorageProgressStore } from '../../src/cursos/index.js';
import { createAsyncStorageProfileStore, createProfileService } from '../../src/perfil/index.js';
import { LIMITE_MENSAJES_DIA, MAXIMO_MENSAJES, TutorError, createTutorService } from '../../src/tutor/index.js';
import { createAsyncStorageConversationStore } from '../../src/tutor/storage.js';
import { conServidor, crearSesion, crearTutor, memoria, transporte } from './servidor.mjs';

const lessonId = '1.2';
const pregunta = '¿Qué es un algoritmo?';
const tutorError = (code) => (error) => error instanceof TutorError && error.code === code;

test('ask pregunta a la API y guarda el intercambio en el móvil', async (t) => {
  const { request } = await conServidor(t);
  const sesion = await crearSesion(request);
  const { tutor, enviar, backend } = crearTutor(request, sesion);

  const respuesta = await tutor.ask(sesion.studentId, { lessonId, question: pregunta });

  assert.ok(respuesta.answer.length > 0);
  assert.ok(respuesta.citations.length > 0);
  assert.ok(respuesta.citations[0].label.startsWith('Ver '), 'el enlace al minuto llega al móvil');
  assert.equal(respuesta.usage.limit, LIMITE_MENSAJES_DIA);
  assert.equal(enviar.llamadas, 1);
  assert.deepEqual(enviar.ultimo, {
    question: pregunta,
    lessonId,
    messages: [],
  }, 'la primera pregunta va sin historial');
  assert.deepEqual(enviar.studentIds, [sesion.studentId], 'el transporte va ligado a la sesión');

  const historial = await tutor.history(sesion.studentId);
  assert.equal(historial.length, 2);
  assert.equal(historial[0].role, 'user');
  assert.equal(historial[0].text, pregunta);
  assert.equal(historial[1].role, 'assistant');
  assert.deepEqual(historial[1].citations, respuesta.citations);

  // El historial se queda en el almacén, no solo en memoria.
  assert.ok(await backend.getItem(`@480-academy/tutor/v1:${JSON.stringify(sesion.studentId)}`));
});

test('envía como mucho los últimos 4 mensajes junto con la pregunta', async (t) => {
  const { request } = await conServidor(t);
  const sesion = await crearSesion(request);
  const { tutor, enviar } = crearTutor(request, sesion);

  for (let i = 1; i <= 3; i += 1) {
    await tutor.ask(sesion.studentId, { lessonId, question: `Pregunta número ${i}` });
  }
  const ultima = await tutor.ask(sesion.studentId, { lessonId, question: '¿Y la última?' });

  assert.ok(enviar.ultimo.messages.length <= MAXIMO_MENSAJES);
  assert.equal(enviar.ultimo.messages.length, 4, '6 mensajes guardados, se mandan los últimos 4');
  assert.equal(enviar.ultimo.messages[0].text, 'Pregunta número 2', 'el corte conserva el orden');
  assert.equal(enviar.ultimo.messages[2].text, 'Pregunta número 3');
  assert.equal(enviar.ultimo.messages[3].role, 'assistant', 'termina con la respuesta del tutor');
  assert.equal(ultima.messages.length, 8);
});

test('el historial es por alumno y el borrado lo pide Perfil', async (t) => {
  const { request } = await conServidor(t);
  const sesionA = await crearSesion(request);
  const sesionB = await crearSesion(request, 'tutor-segundo');
  const backend = memoria();
  const store = createAsyncStorageConversationStore(backend);
  const tutorA = createTutorService({ store, send: transporte(request, sesionA) });
  const tutorB = createTutorService({ store, send: transporte(request, sesionB) });
  const alumnoA = sesionA.studentId;
  const alumnoB = sesionB.studentId;

  await tutorA.ask(alumnoA, { lessonId, question: pregunta });
  await tutorB.ask(alumnoB, { lessonId, question: 'Otra cosa' });
  assert.equal((await tutorA.history(alumnoA)).length, 2);
  assert.equal((await tutorB.history(alumnoB)).length, 2);

  assert.equal(await tutorA.deleteHistory(alumnoA), 'deleted');
  assert.deepEqual(await tutorA.history(alumnoA), []);
  assert.equal(await tutorA.deleteHistory(alumnoA), 'empty');
  assert.equal((await tutorB.history(alumnoB)).length, 2, 'no toca la conversación del otro');

  // Contrato que espera Perfil: createProfileService({ courses, profileStore, tutor }).
  const courses = createCoursesService(createAsyncStorageProgressStore(backend));
  const perfil = createProfileService({
    courses,
    profileStore: createAsyncStorageProfileStore(backend),
    tutor: tutorA,
  });
  await tutorA.ask(alumnoA, { lessonId, question: pregunta });
  const borrado = await perfil.deletePrivacyData(alumnoA, ['tutor']);
  assert.equal(borrado.status, 'success');
  assert.equal(borrado.results[0].scope, 'tutor');
  assert.equal(borrado.results[0].status, 'deleted');
});

test('valida la pregunta en la app, sin gastar una llamada', async (t) => {
  const { request } = await conServidor(t);
  const sesion = await crearSesion(request);
  const { tutor, enviar } = crearTutor(request, sesion);
  const alumno = sesion.studentId;

  await assert.rejects(() => tutor.ask(alumno, { lessonId, question: '   ' }), tutorError('QUESTION_EMPTY'));
  await assert.rejects(() => tutor.ask(alumno, { lessonId, question: 'x'.repeat(601) }), tutorError('QUESTION_TOO_LONG'));
  await assert.rejects(() => tutor.ask(alumno, { lessonId: '', question: pregunta }), tutorError('INVALID_TUTOR_CONTEXT'));
  assert.equal(enviar.llamadas, 0, 'ninguna de las tres ha llegado a la API');

  await assert.rejects(() => tutor.ask(alumno, { lessonId: '9.9', question: pregunta }), tutorError('LESSON_NOT_FOUND'));
  assert.equal(enviar.llamadas, 1, 'una lección inexistente sí se pregunta a la API');
});

test('los errores de la API llegan con su código', async () => {
  const almacen = createAsyncStorageConversationStore(memoria());

  const conLimite = createTutorService({
    store: almacen,
    send: async () => ({ status: 429, body: { code: 'TUTOR_LIMIT', message: 'Has llegado al límite de hoy.' } }),
  });
  await assert.rejects(() => conLimite.ask('alumno', { lessonId, question: pregunta }), tutorError('TUTOR_LIMIT'));

  const caida = createTutorService({
    store: almacen,
    send: async () => { throw new Error('red cortada'); },
  });
  await assert.rejects(() => caida.ask('alumno', { lessonId, question: pregunta }), tutorError('TUTOR_HTTP_ERROR'));

  const conFallo = createTutorService({
    store: almacen,
    send: async () => ({ status: 500, body: { code: 'INTERNAL_ERROR', message: 'ups' } }),
  });
  await assert.rejects(() => conFallo.ask('alumno', { lessonId, question: pregunta }), tutorError('INTERNAL_ERROR'));
});

test('si no se puede guardar la conversación avisa, aunque la API haya respondido', async () => {
  const roto = {
    async read() { throw new Error('almacén roto'); },
    async update() { throw new Error('almacén roto'); },
    async remove() { throw new Error('almacén roto'); },
  };
  const tutor = createTutorService({
    store: /** @type {any} */ (roto),
    send: async () => ({ status: 200, body: { answer: 'hola', citations: [], usage: { used: 1, limit: 20, remaining: 19 } } }),
  });

  await assert.rejects(() => tutor.history('alumno'), tutorError('STORAGE_ERROR'));
  await assert.rejects(() => tutor.ask('alumno', { lessonId, question: pregunta }), tutorError('STORAGE_ERROR'));
  await assert.rejects(() => tutor.deleteHistory('alumno'), tutorError('STORAGE_ERROR'));
});
