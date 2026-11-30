import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  conRespaldo,
  crearModeloResumenDeepSeek,
  crearModeloTutorDeepSeek,
} from '../../api/modelo-deepseek.js';

const entradaTutor = {
  lesson: { id: '3.2', title: 'Estructuras alternativas (SI)', moduleTitle: 'Módulo 3' },
  tramos: [
    {
      segmentId: '3.2.1-a',
      title: 'Qué es una estructura de control',
      explanation: 'Evalúa una condición para decidir qué instrucciones ejecutar.',
      start: 21,
      end: 100,
      texto: 'Una estructura de control permite decidir qué instrucciones se ejecutan según una condición.',
    },
  ],
  texto: 'Una estructura de control permite decidir qué instrucciones se ejecutan según una condición.',
  question: '¿Qué hace una estructura de control?',
  messages: [{ role: 'user', text: 'Hola' }],
};

test('DeepSeek tutor: pide JSON estricto, usa deepseek-chat y filtra segmentIds inventados', async () => {
  /** @type {any} */
  let peticion;
  const fetchFalso = async (url, init) => {
    peticion = { url, headers: init.headers, body: JSON.parse(init.body) };
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              text: 'Evalúa una condición para decidir qué instrucciones se ejecutan.',
              segmentIds: ['3.2.1-a', '9.9.9-inventado', '3.2.1-a'],
            }),
          },
        }],
      }),
    };
  };

  const modelo = crearModeloTutorDeepSeek({ apiKey: 'clave-de-prueba', fetchImpl: /** @type {any} */ (fetchFalso) });
  const salida = await modelo(entradaTutor);

  assert.equal(peticion.url, 'https://api.deepseek.com/chat/completions');
  assert.equal(peticion.headers.Authorization, 'Bearer clave-de-prueba');
  assert.equal(peticion.body.model, 'deepseek-chat');
  assert.deepEqual(peticion.body.response_format, { type: 'json_object' });
  assert.equal(salida.text, 'Evalúa una condición para decidir qué instrucciones se ejecutan.');
  assert.deepEqual(salida.segmentIds, ['3.2.1-a']);
});

test('DeepSeek resumen: redacta el resumen semanal solo con recuentos y datos del catálogo', async () => {
  /** @type {any} */
  let peticion;
  const fetchFalso = async (url, init) => {
    peticion = { url, body: JSON.parse(init.body) };
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Esta semana el tramo más fallado fue Qué es una estructura de control (00:21) con 158 fallos.' } }],
      }),
    };
  };

  const modelo = crearModeloResumenDeepSeek({ apiKey: 'clave-de-prueba', fetchImpl: /** @type {any} */ (fetchFalso) });
  const salida = await modelo({
    periodo: { desde: '2026-11-23', hasta: '2026-11-30' },
    tramos: [{
      lessonTitle: 'Estructuras alternativas (SI)',
      segmentTitle: 'Qué es una estructura de control',
      minuto: '00:21',
      cuenta: 158,
      resumen: 'Evalúa una condición.',
    }],
  });

  assert.equal(peticion.body.model, 'deepseek-chat');
  assert.equal(typeof salida.text, 'string');
  assert.match(salida.text, /00:21/);
  assert.ok(!peticion.body.messages[1].content.includes('undefined'));
});

test('conRespaldo: cae al modelo local si DeepSeek falla (red, 402 o timeout)', async () => {
  const principalRoto = async () => { throw new Error('DeepSeek HTTP 402'); };
  const respaldo = () => ({ text: 'Respuesta local de respaldo', segmentIds: ['3.2.1-a'] });

  const envuelto = conRespaldo(principalRoto, respaldo, 'tutor-test');
  const resultado = await envuelto(entradaTutor);

  assert.deepEqual(resultado, { text: 'Respuesta local de respaldo', segmentIds: ['3.2.1-a'] });
});
