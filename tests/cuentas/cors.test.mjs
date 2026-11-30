import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conServidor } from './servidor.mjs';

const origen = { Origin: 'http://localhost:8081' };
const registro = { usuario: 'demo-cors', contraseña: 'contraseña de prueba', nombre: 'Demo CORS' };

function comprobarCors(respuesta) {
  assert.equal(respuesta.headers['access-control-allow-origin'], '*');
  assert.equal(respuesta.headers['access-control-expose-headers'], 'ETag');
}

test('CORS: la app web puede preguntar antes (OPTIONS) por cada ruta del alumno', async (t) => {
  const { request } = await conServidor(t);
  for (const ruta of ['/registro', '/login', '/progreso/java-desde-0', '/perfil', '/intentos', '/tutor', '/eventos']) {
    const respuesta = await request('OPTIONS', ruta, {
      remoteAddress: '192.168.1.8',
      headers: { ...origen, 'Access-Control-Request-Method': 'PUT' },
    });
    assert.equal(respuesta.status, 204, ruta);
    comprobarCors(respuesta);
    assert.match(respuesta.headers['access-control-allow-methods'], /\bPUT\b/);
    const permitidas = respuesta.headers['access-control-allow-headers'].split(',').map((cabecera) => cabecera.trim());
    for (const cabecera of ['Authorization', 'Content-Type', 'If-Match', 'Idempotency-Key']) {
      assert.ok(permitidas.includes(cabecera), `${ruta} permite ${cabecera}`);
    }
  }
});

test('CORS: las respuestas del alumno, también los errores, dejan leer el ETag', async (t) => {
  const { request } = await conServidor(t);
  const sinSesion = await request('GET', '/progreso/java-desde-0', { headers: origen });
  assert.equal(sinSesion.status, 401);
  comprobarCors(sinSesion);

  const { body: sesion } = await request('POST', '/registro', { body: registro, headers: origen });
  const progreso = await request('GET', '/progreso/java-desde-0', { token: sesion.token, headers: origen });
  assert.equal(progreso.status, 200);
  assert.ok(progreso.etag);
  comprobarCors(progreso);

  const lote = await request('POST', '/eventos', { body: [], headers: { ...origen, 'Idempotency-Key': 'lote-cors' } });
  comprobarCors(lote);
});

test('CORS: el panel, las estadísticas y el resumen siguen siendo solo locales y sin CORS', async (t) => {
  const { request } = await conServidor(t);
  for (const ruta of ['/panel', '/panel/actualizar.js', '/estadisticas', '/resumen']) {
    const local = await request('GET', ruta, { headers: origen });
    assert.equal(local.status, 200, ruta);
    assert.equal(local.headers['access-control-allow-origin'], undefined, ruta);

    const previa = await request('OPTIONS', ruta, { headers: origen });
    assert.notEqual(previa.status, 204, ruta);
    assert.equal(previa.headers['access-control-allow-origin'], undefined, ruta);

    const remota = await request('GET', ruta, { remoteAddress: '192.168.1.8', headers: origen });
    assert.equal(remota.status, 403, ruta);
    assert.equal(remota.headers['access-control-allow-origin'], undefined, ruta);
  }

  const desconocida = await request('OPTIONS', '/no-existe', { headers: origen });
  assert.equal(desconocida.status, 404);
  assert.equal(desconocida.headers['access-control-allow-origin'], undefined);
});
