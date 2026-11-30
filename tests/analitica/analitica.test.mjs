import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { prepararEstadisticasDemo } from '../../api/estadisticas-demo.js';
import { createAnalyticsService } from '../../src/analitica/index.js';
import { course, findLesson, findSegment, getTestSlots, secondsToMMSS } from '../../src/data/catalog.js';
import { createLessonService } from '../../src/leccion/index.js';
import { createTestService } from '../../src/test/index.js';
import { conServidor, crearCliente } from '../cuentas/servidor.mjs';

const salto = { tipo: 'leccion_saltada', lessonId: '1.2' };
const pregunta = getTestSlots('1.2')[0][0];
const repaso = { tipo: 'repaso', lessonId: '1.2', questionId: pregunta.id };

function memoria() {
  let valor = null;
  return {
    async getItem() { return valor; },
    async setItem(clave, nuevo) { valor = nuevo; },
  };
}

test('rechaza lotes inválidos sin registrar eventos y deduplica al reintentar tras reabrir SQLite', async (t) => {
  const servidor = await conServidor(t);
  const { request } = servidor;
  const lote = [salto, repaso, { ...repaso, segmentId: pregunta.segmentId }];
  for (const evento of [
    { ...salto, studentId: 'privado' }, { ...salto, timestamp: '2026-11-30' },
    { ...salto, tipo: 'fallo' }, { ...salto, lessonId: '1.1' }, { ...salto, segmentId: pregunta.segmentId },
    { ...repaso, lessonId: '2.1' }, { ...repaso, segmentId: '2.1.1-a' },
    { ...repaso, questionId: 'desconocida' }, { ...repaso, segmentId: null },
  ]) {
    assert.equal((await request('POST', '/eventos', { body: [...lote, evento] })).body.code, 'INVALID_EVENTS');
  }
  for (const body of [[], lote[0], Array(51).fill(salto)]) {
    assert.equal((await request('POST', '/eventos', { body })).status, 400);
  }
  assert.equal((await request('POST', '/eventos', { body: lote, headers: { 'Idempotency-Key': 'dispositivo' } })).status, 400);
  assert.equal(servidor.db.prepare('SELECT COUNT(*) AS filas FROM recuentos').get().filas, 0);

  const envio = { body: lote, headers: { 'Idempotency-Key': randomUUID() } };
  assert.deepEqual((await request('POST', '/eventos', envio)).body, { guardados: 3 });
  servidor.reopen();
  assert.deepEqual((await request('POST', '/eventos', envio)).body, { guardados: 3 });
  const filas = servidor.db.prepare('SELECT lessonId, segmentId, tipo, cuenta FROM recuentos ORDER BY tipo').all();
  assert.deepEqual(filas.map((fila) => ({ ...fila })), [
    { lessonId: '1.2', segmentId: '', tipo: 'leccion_saltada', cuenta: 1 },
    { lessonId: '1.2', segmentId: pregunta.segmentId, tipo: 'repaso', cuenta: 2 },
  ]);
  assert.deepEqual(servidor.db.prepare('PRAGMA table_info(recuentos)').all().map(({ name }) => name),
    ['dia', 'lessonId', 'segmentId', 'tipo', 'cuenta']);
});

test('la cola conserva los pendientes, reintenta con el mismo id y envía sin datos de sesión', async (t) => {
  const { request } = await conServidor(t);
  const storage = memoria();
  const deps = { storage, crearIdDeLote: randomUUID };
  const solicitudes = [];
  const primera = createAnalyticsService({
    ...deps,
    enviar: async (solicitud) => {
      solicitudes.push(solicitud);
      await request(solicitud.method, solicitud.path, solicitud);
      throw new Error('Se perdió la respuesta tras guardar.');
    },
  });
  await assert.rejects(primera.track({ ...salto, studentId: 'privado' }), { code: 'INVALID_EVENT' });
  await Promise.all(Array.from({ length: 51 }, () => primera.track(salto)));
  await assert.rejects(primera.flush(), { code: 'SEND_ERROR' });

  const segunda = createAnalyticsService({
    ...deps,
    enviar: async (solicitud) => {
      solicitudes.push(solicitud);
      return request(solicitud.method, solicitud.path, solicitud);
    },
  });
  const pendiente = segunda.flush();
  assert.equal(segunda.flush(), pendiente);
  assert.deepEqual(await pendiente, { guardados: 51 });
  assert.deepEqual(await segunda.flush(), { guardados: 0 });
  assert.deepEqual(solicitudes.map(({ body }) => body.length), [50, 50, 1]);
  assert.deepEqual(solicitudes[0], solicitudes[1]);
  assert.deepEqual(Object.keys(solicitudes[1].headers), ['Idempotency-Key']);
  assert.deepEqual(solicitudes[1].body[0], salto);
  const { body } = await request('GET', '/estadisticas');
  assert.equal(body.leccionesMasSaltadas[0].cuenta, 51);
});

test('el ranking aplica el umbral tras sumar días y devuelve los títulos y minutos del catálogo', async (t) => {
  const { db, request } = await conServidor(t);
  const insertar = db.prepare('INSERT INTO recuentos VALUES (?, ?, ?, ?, ?)');
  insertar.run('2026-11-29', '1.2', pregunta.segmentId, 'fallo', 2);
  insertar.run('2026-11-30', '1.2', pregunta.segmentId, 'fallo', 3);
  insertar.run('2026-11-30', '1.2', '', 'leccion_saltada', 4);
  insertar.run('2026-11-30', '2.1', '', 'leccion_saltada', 5);
  insertar.run('2026-11-30', '2.2', '', 'leccion_saltada', 8);
  insertar.run('2026-11-30', '1.2', pregunta.segmentId, 'repaso', 99);
  const { body } = await request('GET', '/estadisticas');
  assert.equal(body.alumnosSimulados, null);
  assert.deepEqual(body.leccionesMasSaltadas.map(({ lessonId, cuenta }) => [lessonId, cuenta]), [['2.2', 8], ['2.1', 5]]);
  assert.equal(body.tramosMasFallados.length, 1);
  const fila = body.tramosMasFallados[0];
  const { segment, lesson } = findSegment(pregunta.segmentId);
  assert.equal(fila.cuenta, 5);
  assert.equal(fila.lessonTitle, lesson.title);
  assert.equal(fila.segmentTitle, segment.title);
  assert.equal(fila.minuto, secondsToMMSS(segment.start));
  assert.equal(fila.startSeconds, segment.start);
  assert.deepEqual((await request('GET', '/estadisticas?desde=2026-11-30')).body.tramosMasFallados, []);
  assert.equal((await request('GET', '/estadisticas?desde=2026-02-30')).body.code, 'INVALID_DATE');
  assert.equal((await request('GET', '/estadisticas?desde=')).status, 400);
});

test('el panel y las estadísticas escuchan solo en el ordenador de la demo', async (t) => {
  const { request } = await conServidor(t);
  for (const ruta of ['/panel', '/panel/estilos.css', '/panel/actualizar.js', '/estadisticas']) {
    assert.equal((await request('GET', ruta, { remoteAddress: '192.168.1.8', headers: { 'X-Forwarded-For': '127.0.0.1' } })).status, 403);
    assert.equal((await request('GET', ruta, { headers: { Host: 'externo.example' } })).status, 403);
    assert.equal((await request('GET', ruta)).status, 200);
  }
  const panel = await request('GET', '/panel');
  assert.match(panel.headers['content-type'], /^text\/html/);
  assert.match(panel.body, /Tramos más fallados/);
  assert.match(panel.body, /Lecciones más saltadas/);
  assert.equal((await request('POST', '/panel')).headers.allow, 'GET');
  assert.equal((await request('GET', '/eventos')).headers.allow, 'POST');
  assert.equal((await request('POST', '/eventos', { remoteAddress: '192.168.1.8', body: [salto] })).status, 200);
});

test('la simulación de 1.200 alumnos persiste y el recorrido del test suma un fallo, un repaso y un salto', async (t) => {
  const servidor = await conServidor(t);
  const { request } = servidor;
  assert.equal(prepararEstadisticasDemo(servidor.db), true);
  servidor.reopen();
  assert.equal(prepararEstadisticasDemo(servidor.db), false);
  assert.equal(servidor.db.prepare("SELECT SUM(cuenta) AS cuenta FROM recuentos_simulados WHERE tipo = 'fallo'").get().cuenta, 1200);
  assert.equal(servidor.db.prepare("SELECT COUNT(*) AS filas FROM cuentas").get().filas, 0);
  const antes = (await request('GET', '/estadisticas')).body;
  assert.equal(antes.alumnosSimulados, 1200);
  assert.ok(antes.leccionesMasSaltadas.every(({ simulado }) => simulado));
  assert.equal((await request('GET', '/estadisticas?desde=9999-12-31')).body.alumnosSimulados, null);

  const { body: sesion } = await request('POST', '/registro', {
    body: { usuario: 'demo-test', contraseña: 'prueba-analitica', nombre: 'Prueba demo' },
  });
  const analytics = createAnalyticsService({
    storage: memoria(), crearIdDeLote: randomUUID,
    enviar: ({ method, path, ...opciones }) => request(method, path, opciones),
  });
  const { studentId } = sesion;
  const { courses, attempts } = crearCliente(request, sesion);
  const lesson = createLessonService(courses, { analytics });
  const servicio = createTestService({ lesson, attempts, random: () => 0 });
  const ids = { courseId: course.id, lessonId: '3.2' };
  await courses.enrollCourse(studentId, course.id);
  const sesionTest = await servicio.startAttempt(studentId, ids, 'before_video');
  const resolver = async (sesionActual, fallarPrimera) => {
    for (const [indice, tarjeta] of sesionActual.questions.entries()) {
      const pregunta = findLesson(ids.lessonId).questions.find(({ id }) => id === tarjeta.id);
      const elegido = indice === 0 && fallarPrimera ? (pregunta.correct + 1) % 4 : pregunta.correct;
      await servicio.answerQuestion(studentId, sesionActual, tarjeta.id, tarjeta.options.indexOf(pregunta.options[elegido]));
    }
  };

  await resolver(sesionTest, true);
  const { segmentId } = getTestSlots(ids.lessonId)[0][0];
  await servicio.reviewQuestion(studentId, sesionTest, sesionTest.questions[0].id);
  assert.equal((await servicio.submitAttempt(studentId, sesionTest)).passed, true);
  const repeticion = await servicio.startAttempt(studentId, ids, 'before_video');
  await resolver(repeticion, false);
  await servicio.submitAttempt(studentId, repeticion);
  assert.deepEqual(await analytics.flush(), { guardados: 2 });

  const despues = (await request('GET', '/estadisticas')).body;
  const contar = ({ tramosMasFallados }) => tramosMasFallados.find((fila) => fila.segmentId === segmentId).cuenta;
  const saltos = ({ leccionesMasSaltadas }) => leccionesMasSaltadas.find((fila) => fila.lessonId === ids.lessonId).cuenta;
  assert.equal(contar(despues), contar(antes) + 1);
  assert.equal(saltos(despues), saltos(antes) + 1);
  assert.equal(servidor.db.prepare("SELECT cuenta FROM recuentos WHERE tipo = 'repaso' AND segmentId = ?").get(segmentId).cuenta, 1);
  assert.ok(!JSON.stringify(despues).includes(studentId));
});
