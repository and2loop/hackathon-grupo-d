import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { conServidor, crearCliente } from './servidor.mjs';

const ejecutar = promisify(execFile);
const comando = fileURLToPath(new URL('../../api/preparar-demo.mjs', import.meta.url));
const courseId = 'java-desde-0';
const ids = { courseId, lessonId: '3.2' };
const avance = { usuario: 'demo-avance-prueba', contraseña: 'clave temporal de avance' };
const nueva = { usuario: 'demo-nueva-prueba', contraseña: 'clave temporal para nueva' };

function preparar(ruta, cuentaNueva = nueva) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return ejecutar(process.execPath, [comando], {
    env: {
      ...env,
      API_DATABASE: ruta,
      DEMO_AVANCE_USER: avance.usuario,
      DEMO_AVANCE_PASSWORD: avance.contraseña,
      DEMO_NUEVA_USER: cuentaNueva.usuario,
      DEMO_NUEVA_PASSWORD: cuentaNueva.contraseña,
    },
  });
}

function cuentaFilas(db, tabla) {
  return db.prepare('SELECT COUNT(*) AS total FROM ' + tabla).get().total;
}

async function entrar(request, body) {
  const response = await request('POST', '/login', { body });
  assert.equal(response.status, 200);
  const { studentId } = response.body;
  return { studentId, ...crearCliente(request, response.body) };
}

test('el comando prepara ambas cuentas una vez y conserva el marcador posterior tras reiniciar la API', async (t) => {
  const api = await conServidor(t);
  const { request, ruta } = api;
  await preparar(ruta);
  assert.equal(cuentaFilas(api.db, 'cuentas'), 2);
  assert.equal(cuentaFilas(api.db, 'cuentas_demo'), 2);
  assert.equal(cuentaFilas(api.db, 'sesiones'), 0);
  assert.equal(cuentaFilas(api.db, 'perfil'), 0);
  assert.equal(cuentaFilas(api.db, 'progreso'), 1);

  const cliente = await entrar(request, avance);
  const { studentId } = cliente;
  const retomar = { ...ids, mode: 'video', positionSeconds: 96 };
  assert.deepEqual(await cliente.home.continueCourse(studentId, courseId), retomar);
  assert.equal((await cliente.courses.listMyCourses(studentId)).active[0].completedLessons, 7);
  const [intento] = await cliente.attempts.listAttempts(studentId);
  assert.equal(intento.lessonId, '3.2');
  assert.equal(intento.correctAnswers, 5);
  assert.equal(intento.evaluatedAnswers, 8);
  assert.equal((await cliente.profile.getProfile(studentId)).summary.accuracy.percentage, 63);
  const fallos = api.db.prepare('SELECT lessonId, segmentId, tipo, cuenta FROM recuentos ORDER BY segmentId').all();
  assert.deepEqual(fallos.map((row) => ({ ...row })), [
    { lessonId: '3.2', segmentId: '3.2.1-a', tipo: 'fallo', cuenta: 1 },
    { lessonId: '3.2', segmentId: '3.2.2-a', tipo: 'fallo', cuenta: 1 },
    { lessonId: '3.2', segmentId: '3.2.2-b', tipo: 'fallo', cuenta: 1 },
  ]);

  const nuevoMarcador = { ...retomar, positionSeconds: 118 };
  await cliente.lesson.savePosition(studentId, nuevoMarcador);
  await preparar(ruta);
  assert.equal(cuentaFilas(api.db, 'sesiones'), 1);
  api.reopen();

  const desdeOtro = await entrar(request, avance);
  assert.equal(desdeOtro.studentId, studentId);
  assert.deepEqual(await desdeOtro.home.continueCourse(studentId, courseId), nuevoMarcador);
  assert.deepEqual(await desdeOtro.attempts.listAttempts(studentId), [intento]);
  assert.equal(cuentaFilas(api.db, 'cuentas'), 2);
  assert.equal(cuentaFilas(api.db, 'intentos'), 1);
  assert.equal(api.db.prepare('SELECT SUM(cuenta) AS total FROM recuentos').get().total, 3);

  const limpio = await entrar(request, nueva);
  assert.deepEqual(await limpio.courses.listMyCourses(limpio.studentId), { active: [], completed: [] });
  assert.equal((await limpio.home.getHome(limpio.studentId)).continuation, null);
  assert.deepEqual(await limpio.attempts.listAttempts(limpio.studentId), []);
});

test('una preparación interrumpida se recupera y un usuario en uso conserva su cuenta', async (t) => {
  const { request, db, ruta } = await conServidor(t);
  db.exec(`
    CREATE TRIGGER fallo_demo BEFORE INSERT ON recuentos
    BEGIN SELECT RAISE(ABORT, 'Fallo controlado'); END
  `);
  await assert.rejects(preparar(ruta), { code: 1 });
  for (const tabla of ['cuentas', 'cuentas_demo', 'progreso', 'intentos', 'recuentos']) {
    assert.equal(cuentaFilas(db, tabla), 0);
  }
  db.exec('DROP TRIGGER fallo_demo');

  const claveAjena = { ...nueva, contraseña: 'otra contraseña de prueba' };
  const response = await request('POST', '/registro', { body: { ...claveAjena, nombre: 'Cuenta ajena' } });
  assert.equal(response.status, 201);
  await assert.rejects(preparar(ruta), { code: 1 });
  const loginAjeno = await request('POST', '/login', { body: claveAjena });
  assert.equal(loginAjeno.body.studentId, response.body.studentId);
  assert.equal(loginAjeno.body.nombre, 'Cuenta ajena');
  assert.equal(cuentaFilas(db, 'cuentas_demo'), 1);
  assert.equal(cuentaFilas(db, 'intentos'), 1);

  await preparar(ruta, { ...nueva, usuario: 'demo-nueva-disponible' });
  assert.equal(cuentaFilas(db, 'cuentas_demo'), 2);
  assert.equal(cuentaFilas(db, 'intentos'), 1);
  assert.equal(db.prepare('SELECT SUM(cuenta) AS total FROM recuentos').get().total, 3);
});
