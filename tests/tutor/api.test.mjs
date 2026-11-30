import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSegment, getSegments } from '../../src/data/catalog.js';
import { limpiarDatosPersonales } from '../../api/tutor.js';
import { crearModeloDemo } from '../../api/modelo-demo.js';
import { conServidor, crearSesion } from './servidor.mjs';

const lessonId = '1.2';
const pregunta = '¿Qué es un algoritmo?';

/** Pregunta de ejemplo con datos personales, para comprobar que la API los borra. */
const preguntaConDatos = 'Soy ana.torres@ejemplo.com, mi móvil es 612 345 678 y mi DNI 12345678Z. ¿Qué es un algoritmo?';

/** @param {{modelo?: unknown}} [opciones] */
async function conTutor(t, opciones = {}) {
  const servidor = await conServidor(t, opciones);
  const sesion = await crearSesion(servidor.request);
  /** @param {Record<string, unknown>} body */
  const preguntar = (body, token = sesion.token) =>
    servidor.request('POST', '/tutor', { token, body });
  return { ...servidor, sesion, preguntar };
}
test('el tutor responde con el temario y enlaza al minuto del vídeo', async (t) => {
  const { preguntar } = await conTutor(t);

  const respuesta = await preguntar({ question: pregunta, lessonId });
  assert.equal(respuesta.status, 200);
  assert.equal(typeof respuesta.body.answer, 'string');
  assert.ok(respuesta.body.answer.length > 0, 'la respuesta no puede ser vacía');

  const [primera] = respuesta.body.citations;
  assert.ok(primera, 'cita al menos un tramo');
  assert.match(primera.label, /^Ver \d{1,2}:\d{2}$/, 'el enlace es «Ver 03:12»');
  assert.ok(findSegment(primera.segmentId), 'el tramo existe en el catálogo');
  assert.ok(getSegments(lessonId).some(({ id }) => id === primera.segmentId), 'el tramo es de esa lección');

  assert.deepEqual(respuesta.body.usage, { used: 1, limit: 20, remaining: 19 });
});

test('fuera del temario no inventa: responde sin citar tramos', async (t) => {
  const { preguntar } = await conTutor(t);

  const respuesta = await preguntar({ question: '¿Cómo descargo la aplicación en mi teléfono?', lessonId });
  assert.equal(respuesta.status, 200);
  assert.deepEqual(respuesta.body.citations, []);
  assert.match(respuesta.body.answer, /No encuentro esa duda en el temario/);

  // También tras una pregunta válida del temario: no hereda el tramo anterior.
  const primera = await preguntar({ question: pregunta, lessonId });
  const segunda = await preguntar({
    question: '¿Quién ganó el mundial de fútbol?',
    lessonId,
    messages: [{ role: 'user', text: pregunta }, { role: 'assistant', text: primera.body.answer }],
  });
  assert.equal(segunda.status, 200);
  assert.deepEqual(segunda.body.citations, []);
  assert.match(segunda.body.answer, /No encuentro esa duda en el temario/);

  // En cambio, un seguimiento corto sin términos nuevos sí aprovecha la pregunta anterior.
  const seguimiento = await preguntar({
    question: '¿Puedes repetirlo?',
    lessonId,
    messages: [{ role: 'user', text: pregunta }, { role: 'assistant', text: primera.body.answer }],
  });
  assert.equal(seguimiento.status, 200);
  assert.ok(seguimiento.body.citations.length > 0);
});

test('al modelo no llegan datos del alumno: solo pregunta, mensajes y lección', async (t) => {
  /** @type {any[]} */
  const entradas = [];
  const demo = crearModeloDemo();
  const { preguntar, sesion } = await conTutor(t, {
    modelo: (entrada) => {
      entradas.push(entrada);
      return demo(entrada);
    },
  });

  await preguntar({
    question: preguntaConDatos,
    lessonId,
    messages: [{ role: 'user', text: 'Mi correo es alumno@centro.edu y vivo en el 612345678' }],
  });

  assert.equal(entradas.length, 1, 'el modelo se llama una sola vez');
  const entrada = entradas[0];
  const serializado = JSON.stringify(entrada);

  assert.ok(!serializado.includes('ana.torres@ejemplo.com'), 'sin el email de la pregunta');
  assert.ok(!serializado.includes('12345678Z'), 'sin el DNI');
  assert.ok(!serializado.includes('612 345 678'), 'sin el teléfono');
  assert.ok(!serializado.includes('alumno@centro.edu'), 'sin el email de los mensajes');
  assert.ok(!serializado.includes(sesion.studentId), 'sin el identificador del alumno');
  assert.ok(!serializado.includes('Ángela Tutor'), 'sin el nombre visible');

  assert.equal(entrada.lesson.id, lessonId, 'llega la lección en la que está');
  assert.ok(Array.isArray(entrada.tramos) && entrada.tramos.length > 0, 'llegan sus tramos');
  assert.ok(typeof entrada.texto === 'string' && entrada.texto.length > 0, 'llega el texto de la lección');
  assert.equal(entrada.messages.length, 1, 'llegan los últimos mensajes');

  const respuesta = await preguntar({ question: pregunta, lessonId });
  assert.equal(respuesta.status, 200, 'limpiar no rompe la pregunta');
});

test('hay un límite de mensajes por alumno y día', async (t) => {
  const { request, preguntar } = await conTutor(t);

  for (let i = 1; i <= 20; i += 1) {
    const respuesta = await preguntar({ question: pregunta, lessonId });
    assert.equal(respuesta.status, 200, `la pregunta ${i} pasa`);
    assert.equal(respuesta.body.usage.used, i);
    assert.equal(respuesta.body.usage.remaining, 20 - i);
  }

  const rechazada = await preguntar({ question: pregunta, lessonId });
  assert.equal(rechazada.status, 429);
  assert.equal(rechazada.body.code, 'TUTOR_LIMIT');

  // El límite es por alumno: otro alumno distinto sigue pudiendo preguntar.
  const otraSesion = await crearSesion(request, 'tutor-segundo');
  const deOtro = await request('POST', '/tutor', {
    token: otraSesion.token,
    body: { question: pregunta, lessonId },
  });
  assert.equal(deOtro.status, 200);
});

test('una pregunta larga ya respondida no bloquea la siguiente', async (t) => {
  const { preguntar } = await conTutor(t);
  const larga = `¿Qué es un algoritmo? ${'Lo pregunto con mucho detalle. '.repeat(16)}`.slice(0, 590);

  const primera = await preguntar({ question: larga, lessonId });
  assert.equal(primera.status, 200);

  // La app reenvía la pregunta y la respuesta anteriores con la siguiente pregunta.
  const segunda = await preguntar({
    question: pregunta,
    lessonId,
    messages: [{ role: 'user', text: larga }, { role: 'assistant', text: primera.body.answer }],
  });
  assert.equal(segunda.status, 200);
});

test('rechaza lecciones y preguntas que no existen', async (t) => {
  const { preguntar } = await conTutor(t);

  const sinLeccion = await preguntar({ question: pregunta });
  assert.equal(sinLeccion.status, 400);
  assert.equal(sinLeccion.body.code, 'INVALID_TUTOR_CONTEXT');

  const leccionRara = await preguntar({ question: pregunta, lessonId: '9.9' });
  assert.equal(leccionRara.status, 404);
  assert.equal(leccionRara.body.code, 'LESSON_NOT_FOUND');

  const vacia = await preguntar({ question: '   ', lessonId });
  assert.equal(vacia.status, 400);
  assert.equal(vacia.body.code, 'INVALID_TUTOR_QUESTION');

  const larga = await preguntar({ question: 'x'.repeat(601), lessonId });
  assert.equal(larga.status, 400);
  assert.equal(larga.body.code, 'INVALID_TUTOR_QUESTION');

  const muchos = await preguntar({
    question: pregunta,
    lessonId,
    messages: Array.from({ length: 5 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'hola' })),
  });
  assert.equal(muchos.status, 400);
  assert.equal(muchos.body.code, 'INVALID_TUTOR_CONTEXT');
});

test('sin modelo la ruta no responde, y un modelo roto da error controlado', async (t) => {
  const sinModelo = await conTutor(t, { modelo: null });
  const rechazada = await sinModelo.preguntar({ question: pregunta, lessonId });
  assert.equal(rechazada.status, 503);
  assert.equal(rechazada.body.code, 'MODEL_NOT_DEFINED');

  const roto = await conTutor(t, { modelo: () => { throw new Error('fallo del modelo'); } });
  const fallo = await roto.preguntar({ question: pregunta, lessonId });
  assert.equal(fallo.status, 500);
  assert.equal(fallo.body.code, 'MODEL_ERROR');
});

test('la ruta pide sesión, como el resto de la API', async (t) => {
  const { request, sesion } = await conTutor(t);

  const sinToken = await request('POST', '/tutor', { body: { question: pregunta, lessonId } });
  assert.equal(sinToken.status, 401);

  const get = await request('GET', '/tutor', { token: sesion.token });
  assert.equal(get.status, 405);
  assert.equal(get.body.code, 'METHOD_NOT_ALLOWED');
});

test('limpiarDatosPersonales borra emails, teléfonos y DNI', () => {
  const limpio = limpiarDatosPersonales(preguntaConDatos);
  assert.ok(!/@/.test(limpio), 'sin emails');
  assert.ok(!/\b\d{8}[A-Z]\b/.test(limpio), 'sin DNI');
  assert.ok(!/612 345 678/.test(limpio), 'sin teléfono');
  assert.match(limpio, /¿Qué es un algoritmo\?/, 'la pregunta se conserva');
});
