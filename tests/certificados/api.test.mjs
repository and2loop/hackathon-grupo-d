import assert from 'node:assert/strict';
import { test } from 'node:test';
import { course, getTestSlots } from '../../src/data/catalog.js';
import { createStudentStorage } from '../../api/almacenamiento.js';
import { createCertificatesService } from '../../api/certificados.js';
import { createCompanyRegistry } from '../../api/certificados-empresa.js';
import { conServidor } from '../cuentas/servidor.mjs';

const lecciones = course.modules.flatMap(({ lessons }) => lessons.map(({ id }) => id));
const conTest = lecciones.filter((id) => getTestSlots(id).length > 0);
const contrasena = 'clase de prueba';
const credenciales = (usuario) => ({ usuario, contraseña: contrasena });

async function alta(request, usuario, nombre = 'Alex García') {
  const respuesta = await request('POST', '/registro', { body: { ...credenciales(usuario), nombre } });
  assert.equal(respuesta.status, 201);
  return respuesta.body;
}

async function guardarProgreso(request, sesion, completadas = lecciones) {
  const respuesta = await request('PUT', '/progreso/' + course.id, {
    ...sesion, body: { completedLessonIds: completadas, resumeLessonId: null, positions: {} },
  });
  assert.equal(respuesta.status, 200);
}

async function entregar(request, sesion, lessonId, aciertos, tipo = 'before_video') {
  const answers = getTestSlots(lessonId).map(([pregunta], indice) => ({
    questionId: pregunta.id,
    chosen: indice < aciertos ? pregunta.correct : (pregunta.correct + 1) % pregunta.options.length,
  }));
  const body = tipo === 'review'
    ? { kind: tipo, lessonId: null, entry: null, answers }
    : { kind: 'lesson', lessonId, entry: tipo, answers };
  const respuesta = await request('POST', '/intentos', { ...sesion, body });
  assert.equal(respuesta.status, 201);
  assert.equal(respuesta.body.correctAnswers, aciertos);
}

async function aprobar(request, sesion, ids = conTest) {
  for (const id of ids) await entregar(request, sesion, id, 8);
}

function obtener(request, sesion) {
  return request('POST', '/certificados', {
    ...sesion, body: { courseId: course.id, studentId: 'otro', holderName: 'Nombre inyectado' },
  });
}

function verificar(request, sesion, codigo) {
  return request('POST', '/empresa/verificaciones', { ...sesion, body: { codigo } });
}

test('exige inscripción, las 15 confirmaciones y un aprobado propio de 6/8 en cada test', async (t) => {
  const { request } = await conServidor(t);
  const alumno = await alta(request, 'alumno');
  const otro = await alta(request, 'otro');
  assert.equal((await obtener(request, {})).status, 401);
  assert.equal((await request('POST', '/certificados', { ...alumno, body: { courseId: 'desconocido' } })).status, 404);
  let respuesta = await obtener(request, alumno);
  assert.equal(respuesta.status, 409);
  assert.equal(respuesta.body.code, 'COURSE_INCOMPLETE');
  assert.equal(respuesta.body.enrolled, false);
  assert.deepEqual(respuesta.body.pendingLessons.map(({ id }) => id), lecciones);

  await guardarProgreso(request, alumno);
  respuesta = await obtener(request, alumno);
  assert.deepEqual(respuesta.body.pendingLessons.map(({ id }) => id), conTest);
  assert.ok(respuesta.body.pendingLessons.every(({ reason }) => reason === 'passed_test'));

  const ultima = conTest.at(-1);
  await aprobar(request, alumno, conTest.slice(0, -1));
  await entregar(request, otro, ultima, 8);
  await entregar(request, alumno, ultima, 8, 'review');
  await entregar(request, alumno, ultima, 5);
  respuesta = await obtener(request, alumno);
  assert.deepEqual(respuesta.body.pendingLessons.map(({ id }) => id), [ultima]);

  await entregar(request, alumno, ultima, 6, 'after_video');
  await entregar(request, alumno, ultima, 5);
  await guardarProgreso(request, alumno, lecciones.filter((id) => id !== '1.1'));
  respuesta = await obtener(request, alumno);
  assert.deepEqual(respuesta.body.pendingLessons.map(({ id, reason }) => [id, reason]), [['1.1', 'confirmation']]);
  await guardarProgreso(request, alumno);

  respuesta = await obtener(request, alumno);
  assert.equal(respuesta.status, 201);
  assert.equal(respuesta.body.holderName, alumno.nombre);
  assert.equal(respuesta.body.title, course.title);
  assert.equal(respuesta.body.issuer, '480 Academy');
  assert.equal(respuesta.body.status, 'vigente');
  assert.equal(new Date(respuesta.body.issuedAt).toISOString(), respuesta.body.issuedAt);
  assert.equal(Buffer.from(respuesta.body.code, 'base64url').length, 16);
});

test('migra SQLite previo, emite una vez, recupera tras reinicio y conserva la ficha de cada edición', async (t) => {
  const api = await conServidor(t);
  const { request } = api;
  const alumno = await alta(request, 'historico');
  const otro = await alta(request, 'otro');
  await aprobar(request, alumno);
  await guardarProgreso(request, alumno);
  api.db.exec(`
    DROP TABLE certificados;
    DROP TABLE empleados_empresa;
    DROP TABLE administradores_empresa;
    DROP TABLE empresas;
    DROP INDEX intentos_aprobados_certificados;
  `);
  api.reopen();
  const [a, b] = await Promise.all([obtener(request, alumno), obtener(request, alumno)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.deepEqual(a.body, b.body);
  const ficha = a.body;
  api.reopen();
  assert.deepEqual((await obtener(request, alumno)).body, ficha);
  const lista = await request('GET', '/certificados', alumno);
  assert.deepEqual(lista.body, [{ id: ficha.id, title: ficha.title, issuedAt: ficha.issuedAt }]);
  const detalle = await request('GET', '/certificados/' + ficha.id, alumno);
  assert.deepEqual(detalle.body, ficha);
  assert.equal(detalle.headers['cache-control'], 'no-store');
  assert.equal((await request('GET', '/certificados/' + ficha.id, otro)).status, 404);
  assert.deepEqual((await request('GET', '/certificados', otro)).body, []);
  assert.equal((await request('OPTIONS', '/certificados/' + ficha.id)).headers['access-control-allow-origin'], '*');

  const servicio = createCertificatesService(api.db, {
    storage: createStudentStorage(api.db),
    edition: { issuer: '480 Academy', title: 'Java · edición nueva', courseId: course.id, edition: '2',
      lessons: [{ id: '1.1', title: 'Presentación', requiresTest: false }] },
  });
  const { certificate } = await servicio.issue(alumno.studentId, course.id);
  assert.equal(certificate.edition, '2');
  assert.equal(certificate.title, 'Java · edición nueva');
  assert.notEqual(certificate.id, ficha.id);
  assert.deepEqual((await request('GET', '/certificados/' + ficha.id, alumno)).body, ficha);
});

test('verifica por relación activa, conserva revocados y limita los campos y consultas', async (t) => {
  const { request, db } = await conServidor(t);
  const a = await alta(request, 'empleado-a');
  const b = await alta(request, 'empleado-b');
  const adminA = await alta(request, 'admin-a', 'Administradora A');
  const adminB = await alta(request, 'admin-b', 'Administrador B');
  for (const alumno of [a, b]) {
    await aprobar(request, alumno);
    await guardarProgreso(request, alumno);
  }
  const ficha = (await obtener(request, a)).body;
  const fichaAjena = (await obtener(request, b)).body;
  const registro = createCompanyRegistry(db);
  for (const empresa of ['empresa-a', 'empresa-b']) {
    await registro.addCompany(empresa, empresa);
  }
  await assert.rejects(registro.changeAssignment('empleado', 'alta', 'empleado-a', 'empresa-a', 'Otra persona'));
  await registro.changeAssignment('empleado', 'alta', 'empleado-a', 'empresa-a', a.nombre);
  await registro.changeAssignment('empleado', 'alta', 'empleado-b', 'empresa-b', b.nombre);
  await registro.changeAssignment('administrador', 'alta', 'admin-a', 'empresa-a');
  await registro.changeAssignment('administrador', 'alta', 'admin-b', 'empresa-b');

  const recuentos = () => db.prepare('SELECT * FROM recuentos').all();
  const antes = recuentos();
  assert.equal((await request('GET', '/empresa/verificar')).status, 200);
  assert.equal((await request('GET', '/empresa/verificar', a)).status, 403);
  assert.equal((await verificar(request, {}, ficha.code)).status, 401);
  assert.equal((await verificar(request, a, ficha.code)).status, 403);
  assert.equal((await request('POST', '/empresa/sesion', { body: credenciales('empleado-a') })).status, 403);
  const sesion = await request('POST', '/empresa/sesion', { body: credenciales('admin-a') });
  assert.equal(sesion.status, 200);
  assert.deepEqual(Object.keys(sesion.body), ['token']);

  const autorizado = await verificar(request, sesion.body, ficha.code);
  assert.equal(autorizado.status, 200);
  assert.equal(autorizado.headers['cache-control'], 'no-store');
  assert.equal(autorizado.headers['access-control-allow-origin'], undefined);
  assert.deepEqual(autorizado.body, {
    issuer: ficha.issuer, holderName: a.nombre, title: ficha.title, issuedAt: ficha.issuedAt, status: 'vigente',
  });
  assert.equal((await verificar(request, adminB, fichaAjena.code)).status, 200);
  const desconocido = await verificar(request, adminA, '0123456789012345678901');
  assert.equal(desconocido.status, 404);
  assert.equal(desconocido.body.message, 'Certificado no disponible');
  assert.deepEqual(await verificar(request, adminA, fichaAjena.code), desconocido);
  assert.deepEqual(await verificar(request, adminB, ficha.code), desconocido);

  const servicio = createCertificatesService(db, { storage: createStudentStorage(db) });
  await servicio.revoke(ficha.id);
  assert.deepEqual((await obtener(request, a)).body, { ...ficha, status: 'revocado' });
  assert.equal((await verificar(request, adminA, ficha.code)).body.status, 'revocado');
  const nueva = await servicio.replace(ficha.id, 'Alex García Ramos');
  assert.equal(nueva.status, 'vigente');
  assert.notEqual(nueva.code, ficha.code);
  assert.equal((await verificar(request, adminA, nueva.code)).body.holderName, nueva.holderName);
  assert.equal((await verificar(request, adminA, ficha.code)).body.status, 'revocado');
  assert.deepEqual((await obtener(request, a)).body, { ...nueva });
  await assert.rejects(servicio.replace(ficha.id, 'Otro nombre'), { code: 'CERTIFICATE_ALREADY_REPLACED' });
  assert.equal(db.prepare('SELECT replaces_id FROM certificados WHERE id = ?').get(nueva.id).replaces_id, ficha.id);

  await registro.changeAssignment('empleado', 'baja', 'empleado-a', 'empresa-a');
  assert.deepEqual(await verificar(request, adminA, nueva.code), desconocido);
  assert.equal((await request('GET', '/certificados/' + nueva.id, a)).status, 200);
  await registro.changeAssignment('administrador', 'baja', 'admin-a', 'empresa-a');
  assert.equal((await verificar(request, sesion.body, ficha.code)).status, 403);
  assert.deepEqual(recuentos(), antes);

  for (let i = 0; i < 28; i++) assert.equal((await verificar(request, adminB, fichaAjena.code)).status, 200);
  const limite = await verificar(request, adminB, fichaAjena.code);
  assert.equal(limite.status, 429);
  assert.equal(limite.headers['retry-after'], '60');
});
