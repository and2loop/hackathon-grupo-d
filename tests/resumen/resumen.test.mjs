import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearModeloResumenDemo } from '../../api/modelo-resumen-demo.js';
import { findSegment, secondsToMMSS } from '../../src/data/catalog.js';
import { conServidor } from '../cuentas/servidor.mjs';

const hoy = new Date().toISOString().slice(0, 10);
/** @param {number} dias */
const haceDias = (dias) => new Date(Date.now() - dias * 86400000).toISOString().slice(0, 10);

/** Recuento de fallos en un tramo, con el día UTC por defecto. */
function fallo(segmentId, cuenta, dia = hoy) {
  return {
    dia,
    lessonId: segmentId.split('.').slice(0, 2).join('.'),
    segmentId,
    tipo: 'fallo',
    cuenta,
  };
}

/**
 * Suma recuentos; una fila repetida suma 1, como haría un evento nuevo.
 * @param {import('node:sqlite').DatabaseSync} db @param {Array<Record<string, string|number>>} filas
 */
function sumarRecuentos(db, filas) {
  const insertar = db.prepare(`
    INSERT INTO recuentos (dia, lessonId, segmentId, tipo, cuenta) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (dia, lessonId, segmentId, tipo) DO UPDATE SET cuenta = recuentos.cuenta + 1
  `);
  for (const { dia, lessonId, segmentId = '', tipo, cuenta } of filas) {
    insertar.run(dia, lessonId, segmentId, tipo, cuenta);
  }
}

test('el resumen explica los 3 tramos más fallados con título, minuto y resumen', async (t) => {
  const { db, request } = await conServidor(t);
  sumarRecuentos(db, [
    fallo('1.2.1-a', 12),
    fallo('2.1.1-a', 9),
    fallo('1.2.1-b', 7),
    fallo('1.2.1-c', 4), // por debajo del umbral de 5
    { dia: hoy, lessonId: '2.1', tipo: 'leccion_saltada', cuenta: 40 },
    fallo('2.1.1-b', 30, haceDias(9)), // fuera de los últimos 7 días
  ]);

  const { status, body } = await request('GET', '/resumen');
  assert.equal(status, 200);
  assert.deepEqual(body.tramos.map(({ segmentId, cuenta }) => [segmentId, cuenta]),
    [['1.2.1-a', 12], ['2.1.1-a', 9], ['1.2.1-b', 7]], 'los tres primeros por frecuencia');
  assert.deepEqual(body.periodo, { desde: haceDias(6), hasta: hoy });

  for (const tramo of body.tramos) {
    const { segment, lesson } = findSegment(tramo.segmentId);
    assert.equal(tramo.lessonTitle, lesson.title);
    assert.equal(tramo.segmentTitle, segment.title);
    assert.equal(tramo.minuto, secondsToMMSS(segment.start));
    assert.ok(body.texto.includes(segment.title), `el texto cita «${segment.title}»`);
    assert.ok(body.texto.includes(secondsToMMSS(segment.start)), 'el texto cita el minuto');
    assert.ok(body.texto.includes(segment.explanation), 'el texto pega el resumen del tramo');
  }
  const fueraDeUmbral = findSegment('1.2.1-c').segment.title;
  assert.ok(!body.texto.includes(fueraDeUmbral), 'un tramo con menos de 5 fallos no entra');
});

test('al modelo solo llegan recuentos y el título y el resumen de los tramos', async (t) => {
  const entradas = [];
  const demo = crearModeloResumenDemo();
  const { db, request } = await conServidor(t, {
    modeloResumen: (entrada) => {
      entradas.push(entrada);
      return demo(entrada);
    },
  });
  sumarRecuentos(db, [fallo('1.2.1-a', 12), fallo('2.1.1-a', 9), fallo('1.2.1-b', 7)]);
  const { body: sesion } = await request('POST', '/registro', {
    body: { usuario: 'tutor-resumen', contraseña: 'secreta-resumen', nombre: 'Ana Torres' },
  });
  assert.equal(sesion.nombre, 'Ana Torres');

  const { status } = await request('GET', '/resumen');
  assert.equal(status, 200);
  assert.equal(entradas.length, 1, 'una sola llamada al modelo');

  const entrada = entradas[0];
  assert.deepEqual(Object.keys(entrada), ['periodo', 'tramos']);
  assert.deepEqual(Object.keys(entrada.periodo), ['desde', 'hasta']);
  assert.equal(entrada.tramos.length, 3);
  for (const tramo of entrada.tramos) {
    assert.deepEqual(Object.keys(tramo), ['lessonTitle', 'segmentTitle', 'minuto', 'cuenta', 'resumen']);
  }
  assert.deepEqual(entrada.tramos.map(({ cuenta }) => cuenta), [12, 9, 7], 'lleva los recuentos');

  const serializado = JSON.stringify(entrada);
  for (const datoDeAlumno of ['tutor-resumen', 'Ana Torres', 'secreta-resumen', 'studentId', 'token', sesion.studentId]) {
    assert.ok(!serializado.includes(datoDeAlumno), `no llega «${datoDeAlumno}» al modelo`);
  }
});

test('el texto del modelo pega el resumen del tramo y no inventa causas', () => {
  const demo = crearModeloResumenDemo();
  const tramos = [
    {
      lessonTitle: 'Condicionales', segmentTitle: 'El if anidado', minuto: '04:12', cuenta: 18,
      resumen: 'Un if dentro de otro if solo se ejecuta si las dos condiciones se cumplen.',
    },
    {
      lessonTitle: 'Bucles', segmentTitle: 'El while', minuto: '07:35', cuenta: 11,
      resumen: 'El while repite mientras la condición sea verdadera y necesita una salida.',
    },
  ];
  const salida = demo({ periodo: { desde: '2026-11-24', hasta: '2026-11-30' }, tramos });

  // Composición exacta: todo lo que sale estaba en la entrada, nada más.
  assert.equal(salida.text,
    'Resumen del periodo 2026-11-24 al 2026-11-30. Los tramos con más fallos son:\n\n' +
    '1. «El if anidado» (Condicionales · 04:12) — 18 fallos. Un if dentro de otro if solo se ejecuta si las dos condiciones se cumplen.\n\n' +
    '2. «El while» (Bucles · 07:35) — 11 fallos. El while repite mientras la condición sea verdadera y necesita una salida.');
});

test('sin fecha el periodo son los últimos 7 días y la fecha se valida', async (t) => {
  const { db, request } = await conServidor(t);
  sumarRecuentos(db, [fallo('1.2.1-a', 12), fallo('2.1.1-b', 30, haceDias(9))]);

  const defecto = await request('GET', '/resumen');
  assert.equal(defecto.status, 200);
  assert.deepEqual(defecto.body.periodo, { desde: haceDias(6), hasta: hoy });
  assert.deepEqual(defecto.body.tramos.map(({ segmentId }) => segmentId), ['1.2.1-a']);

  const ampliado = await request('GET', `/resumen?desde=${haceDias(9)}`);
  assert.deepEqual(ampliado.body.tramos.map(({ segmentId }) => segmentId), ['2.1.1-b', '1.2.1-a']);

  assert.equal((await request('GET', '/resumen?desde=2026-02-30')).body.code, 'INVALID_DATE');
  assert.equal((await request('GET', '/resumen?desde=')).status, 400);
});

test('el texto se guarda para no repetir llamadas al modelo', async (t) => {
  const llamadas = [];
  const demo = crearModeloResumenDemo();
  const { db, request } = await conServidor(t, {
    modeloResumen: (entrada) => {
      llamadas.push(entrada);
      return demo(entrada);
    },
  });
  sumarRecuentos(db, [fallo('1.2.1-a', 12)]);

  const primera = await request('GET', '/resumen');
  const segunda = await request('GET', '/resumen');
  assert.equal(llamadas.length, 1, 'la segunda consulta reutiliza el texto');
  assert.deepEqual(segunda.body, primera.body);

  sumarRecuentos(db, [fallo('1.2.1-a', 1)]);
  const tercera = await request('GET', '/resumen');
  assert.equal(llamadas.length, 2, 'con recuentos nuevos vuelve a llamar al modelo');
  assert.equal(tercera.body.tramos[0].cuenta, 13);
});

test('sin modelo devuelve 503, salvo cuando no hay tramos que resumir', async (t) => {
  const { db, request } = await conServidor(t, { modeloResumen: null });

  const vacio = await request('GET', '/resumen');
  assert.equal(vacio.status, 200, 'sin tramos no hace falta modelo');
  assert.equal(vacio.body.texto, null);
  assert.deepEqual(vacio.body.tramos, []);

  sumarRecuentos(db, [fallo('1.2.1-a', 12)]);
  const sinModelo = await request('GET', '/resumen');
  assert.equal(sinModelo.status, 503);
  assert.equal(sinModelo.body.code, 'MODEL_NOT_DEFINED');
});

test('un modelo que falla o responde mal devuelve 500 MODEL_ERROR', async (t) => {
  const caido = await conServidor(t, {
    modeloResumen: async () => {
      throw new Error('sin GPU para el modelo');
    },
  });
  sumarRecuentos(caido.db, [fallo('1.2.1-a', 12)]);
  const respuestaCaida = await caido.request('GET', '/resumen');
  assert.equal(respuestaCaida.status, 500);
  assert.equal(respuestaCaida.body.code, 'MODEL_ERROR');

  const malo = await conServidor(t, { modeloResumen: async () => ({}) });
  sumarRecuentos(malo.db, [fallo('1.2.1-a', 12)]);
  const respuesta = await malo.request('GET', '/resumen');
  assert.equal(respuesta.status, 500);
  assert.equal(respuesta.body.code, 'MODEL_ERROR');
});

test('el resumen y el panel escuchan solo en el ordenador de la demo', async (t) => {
  const { request } = await conServidor(t);

  const remota = await request('GET', '/resumen', {
    remoteAddress: '192.168.1.8',
    headers: { 'X-Forwarded-For': '127.0.0.1' },
  });
  assert.equal(remota.status, 403);
  assert.equal((await request('GET', '/resumen', { headers: { Host: 'externo.example' } })).status, 403);
  assert.equal((await request('GET', '/resumen')).status, 200);
  assert.equal((await request('POST', '/resumen')).headers.allow, 'GET');

  const panel = await request('GET', '/panel');
  assert.match(panel.headers['content-type'], /^text\/html/);
  assert.match(panel.body, /Resumen semanal para tutores/);
  const script = await request('GET', '/panel/actualizar.js');
  assert.match(script.body, /\/resumen\?/, 'el panel pide el resumen a su ruta');
});
