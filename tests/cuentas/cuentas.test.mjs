import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { abrirBaseDeDatos } from '../../api/base-de-datos.js';
import { createApiServer } from '../../api/server.js';
import { createCoursesService, createHttpProgressStore } from '../../src/cursos/index.js';
import { getShorts } from '../../src/data/catalog.js';
import { createHomeService } from '../../src/inicio/index.js';
import { createLessonService } from '../../src/leccion/index.js';
import { createHttpProfileStore, createProfileService } from '../../src/perfil/index.js';

const curso = 'java-desde-0';
const credenciales = { usuario: 'demo-prueba', contraseña: '  contraseña de prueba  ' };
const registro = { ...credenciales, nombre: 'Ángela Demo' };

async function conServidor(t) {
  const directorio = await mkdtemp(join(tmpdir(), '480-cuentas-'));
  const ruta = join(directorio, 'academia.sqlite');
  let db = abrirBaseDeDatos(ruta);
  let server = createApiServer(db);
  t.after(async () => {
    db.close();
    await rm(directorio, { recursive: true, force: true });
  });

  // El servidor recibe el mismo evento que en HTTP. No se abre un puerto.
  function request(method, url, { token, body, rawBody, headers = {} } = {}) {
    const chunks = rawBody !== undefined ? [Buffer.from(rawBody)]
      : body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
    const request = Object.assign(Readable.from(chunks), {
      method,
      url,
      headers: {
        ...Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    });

    return new Promise((resolve, reject) => {
      let status;
      const responseHeaders = {};
      server.emit('request', request, {
        setHeader(name, value) { responseHeaders[name.toLowerCase()] = value; },
        writeHead(code, headers) {
          status = code;
          for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
        },
        end(data) {
          try {
            resolve({ status, body: JSON.parse(data), etag: responseHeaders.etag, headers: responseHeaders });
          } catch (error) {
            reject(error);
          }
        },
      });
    });
  }

  return {
    request,
    ruta,
    get db() { return db; },
    reopen() {
      db.close();
      db = abrirBaseDeDatos(ruta);
      server = createApiServer(db);
    },
  };
}

function crearCliente(request, sesion) {
  const enviar = (studentId, { method, path, body, headers }) => {
    assert.equal(studentId, sesion.studentId);
    return request(method, path, { token: sesion.token, body, headers });
  };
  const progressStore = createHttpProgressStore(enviar);
  const profileStore = createHttpProfileStore(enviar);
  const courses = createCoursesService(progressStore);
  return {
    enviar,
    progressStore,
    profileStore,
    courses,
    home: createHomeService(courses),
    lesson: createLessonService(courses),
    profile: createProfileService({ courses, profileStore }),
  };
}

test('registro, acceso con identidad estable, credenciales protegidas y sesión obligatoria', async (t) => {
  const { request, db, ruta } = await conServidor(t);
  const creada = await request('POST', '/registro', { body: registro });
  assert.equal(creada.status, 201);
  assert.equal(creada.body.nombre, registro.nombre);
  assert.deepEqual(Object.keys(creada.body).sort(), ['nombre', 'studentId', 'token']);

  const otraSesion = await request('POST', '/login', { body: credenciales });
  assert.equal(otraSesion.status, 200);
  assert.equal(otraSesion.body.studentId, creada.body.studentId);
  assert.equal(otraSesion.body.nombre, creada.body.nombre);
  assert.notEqual(otraSesion.body.token, creada.body.token);

  const duplicada = await request('POST', '/registro', {
    body: { ...registro, usuario: ' DEMO-PRUEBA ' },
  });
  assert.equal(duplicada.status, 409);
  assert.equal(duplicada.body.code, 'USER_EXISTS');
  const claveIncorrecta = await request('POST', '/login', {
    body: { ...credenciales, contraseña: credenciales.contraseña.trim() },
  });
  assert.equal(claveIncorrecta.status, 401);
  assert.equal(claveIncorrecta.body.code, 'INVALID_CREDENTIALS');

  const otraCuenta = await request('POST', '/registro', { body: { ...registro, usuario: 'otra' } });
  assert.equal(otraCuenta.status, 201);
  assert.notEqual(otraCuenta.body.studentId, creada.body.studentId);
  const [primera, segunda] = db.prepare('SELECT sal, hash FROM cuentas ORDER BY usuario').all();
  assert.equal(primera.sal.length, 16);
  assert.equal(primera.hash.length, 64);
  assert.notDeepEqual(primera.sal, segunda.sal);
  assert.notDeepEqual(primera.hash, segunda.hash);
  for (const { sal, hash } of [primera, segunda]) {
    assert.deepEqual(Buffer.from(hash), scryptSync(credenciales.contraseña, sal, 64));
  }
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  const bytes = await readFile(ruta);
  assert.equal(bytes.includes(credenciales.contraseña), false);
  assert.equal(bytes.includes(creada.body.token), false);

  for (const path of ['/perfil', `/progreso/${curso}`]) {
    for (const token of [undefined, 'A'.repeat(43)]) {
      const response = await request('GET', path, { token });
      assert.equal(response.status, 401);
      assert.equal(response.body.code, 'UNAUTHORIZED');
    }
  }
  db.prepare('UPDATE sesiones SET expira = 0 WHERE student_id = ?').run(creada.body.studentId);
  assert.equal((await request('GET', '/perfil', creada.body)).status, 401);
});

test('dos clientes recuperan el vídeo y el short, incluso tras reabrir SQLite', async (t) => {
  const api = await conServidor(t);
  const { request } = api;
  const { body: sesionA } = await request('POST', '/registro', { body: registro });
  const alumno = sesionA.studentId;
  const a = crearCliente(request, sesionA);
  assert.equal(await a.progressStore.read(alumno, curso), null);
  await a.courses.enrollCourse(alumno, curso);
  const [short] = getShorts('1.1');
  await a.lesson.savePosition(alumno, { courseId: curso, lessonId: '1.1', mode: 'video', positionSeconds: 42.5 });
  await a.lesson.savePosition(alumno, { courseId: curso, lessonId: '1.1', mode: 'shorts', segmentId: short.id });
  await a.profile.setDisplayName(alumno, 'Ángela');
  await a.profile.setNotifications(alumno, true);

  const { body: sesionB } = await request('POST', '/login', { body: credenciales });
  const b = crearCliente(request, sesionB);
  const esperado = { courseId: curso, lessonId: '1.1', mode: 'video', positionSeconds: 42.5 };
  assert.deepEqual(await b.home.continueCourse(alumno, curso), esperado);
  assert.deepEqual(await b.courses.getResumeTarget(alumno, curso, 'shorts'), {
    courseId: curso, lessonId: '1.1', mode: 'shorts', segmentId: short.id,
  });
  assert.equal((await b.profile.getProfile(alumno)).identity.displayName, 'Ángela');
  assert.equal((await b.profile.getNotifications(alumno)).enabled, true);

  api.reopen();
  assert.deepEqual(await b.home.continueCourse(alumno, curso), esperado);
  assert.equal((await b.profile.getNotifications(alumno)).enabled, true);

  const { body: otraSesion } = await request('POST', '/registro', { body: { ...registro, usuario: 'otro' } });
  const c = crearCliente(request, otraSesion);
  assert.deepEqual(await c.courses.listMyCourses(otraSesion.studentId), { active: [], completed: [] });
  assert.deepEqual(await c.profileStore.read(otraSesion.studentId), {
    localDisplayName: null, notificationsEnabled: false,
  });
  assert.equal((await request('GET', `/progreso/${curso}?studentId=${alumno}`, otraSesion)).body, null);
  const ajeno = await request('PUT', '/perfil', {
    token: otraSesion.token,
    body: { studentId: alumno, localDisplayName: 'Otro alumno', notificationsEnabled: false },
  });
  assert.deepEqual(ajeno.body, { localDisplayName: 'Otro alumno', notificationsEnabled: false });
  assert.equal((await b.profile.getProfile(alumno)).identity.displayName, 'Ángela');

  assert.equal(await b.profileStore.remove(alumno), true);
  assert.equal(await b.profileStore.remove(alumno), false);
  assert.equal((await b.profile.getNotifications(alumno)).enabled, false);
  assert.deepEqual(await b.home.continueCourse(alumno, curso), esperado);
  assert.equal((await request('POST', '/login', { body: credenciales })).body.studentId, alumno);
  assert.equal((await c.profile.getProfile(otraSesion.studentId)).identity.displayName, 'Otro alumno');
});

test('los almacenes serializan cambios y borrados, y releen si otro cliente escribe', async (t) => {
  const { request } = await conServidor(t);
  const { body: sesion } = await request('POST', '/registro', { body: registro });
  const { studentId } = sesion;
  const { body: otraSesion } = await request('POST', '/login', { body: credenciales });
  const a = crearCliente(request, sesion);
  const b = crearCliente(request, otraSesion);

  const nombres = createHttpProfileStore(a.enviar);
  await Promise.all([
    a.profileStore.update(studentId, (settings) => ({ ...settings, localDisplayName: 'Uno' })),
    nombres.update(studentId, (settings) => ({ ...settings, notificationsEnabled: true })),
  ]);
  assert.deepEqual(await a.profileStore.read(studentId), { localDisplayName: 'Uno', notificationsEnabled: true });

  const [borrado] = await Promise.all([
    nombres.remove(studentId),
    a.profileStore.update(studentId, (settings) => ({ ...settings, localDisplayName: 'Dos' })),
  ]);
  assert.equal(borrado, true);
  assert.deepEqual(await a.profileStore.read(studentId), { localDisplayName: 'Dos', notificationsEnabled: false });

  await a.courses.enrollCourse(studentId, curso);
  let avisoLectura;
  const leido = new Promise((resolve) => { avisoLectura = resolve; });
  let liberarEscritura;
  const bloqueo = new Promise((resolve) => { liberarEscritura = resolve; });

  let escrituras = 0;
  const estados = [];
  const almacénLento = createHttpProgressStore(async (id, solicitud) => {
    if (solicitud.method === 'PUT' && ++escrituras === 1) {
      avisoLectura();
      await bloqueo;
    }
    const respuesta = await a.enviar(id, solicitud);
    if (solicitud.method === 'PUT') estados.push(respuesta.status);
    return respuesta;
  });

  const cambio = createCoursesService(almacénLento).completeLesson(studentId, curso, '1.1');
  await leido;
  try {
    await b.courses.saveLessonPosition(studentId, curso, '1.2', { mode: 'video', positionSeconds: 22 });
  } finally {
    liberarEscritura();
  }
  await cambio;
  assert.equal(escrituras, 2);
  assert.deepEqual(estados, [412, 200]);
  const resultado = await b.progressStore.read(studentId, curso);
  assert.deepEqual(resultado.completedLessonIds, ['1.1']);
  assert.equal(resultado.positions['1.2'].positionSeconds, 22);

  let peticiones = 0;
  const noOp = createHttpProgressStore((id, solicitud) => {
    peticiones += 1;
    assert.equal(solicitud.method, 'GET');
    return a.enviar(id, solicitud);
  });
  assert.deepEqual(await noOp.update(studentId, curso, (actual) => actual), resultado);
  assert.equal(peticiones, 1);

  const error = new Error('Fallo de prueba');
  await assert.rejects(nombres.update(studentId, () => { throw error; }), error);
  assert.equal(await nombres.remove(studentId), true);
});

test('las rutas rechazan formatos inválidos sin cambiar los registros', async (t) => {
  const { request } = await conServidor(t);
  const { body: sesion } = await request('POST', '/registro', { body: registro });
  const { token } = sesion;

  for (const [method, url, options, status, code] of [
    ['PUT', '/perfil', { rawBody: '{' }, 400, 'INVALID_BODY'],
    ['PUT', '/perfil', { body: { notificationsEnabled: true } }, 400, 'INVALID_PROFILE'],
    ['PUT', '/perfil', { body: { localDisplayName: 'x'.repeat(64 * 1024), notificationsEnabled: true } },
      413, 'BODY_TOO_LARGE'],
    ['PUT', `/progreso/${curso}`, { body: { completedLessonIds: [], resumeLessonId: null, positions: [] } },
      400, 'INVALID_PROGRESS'],
    ['GET', '/progreso/inexistente', {}, 404, 'COURSE_NOT_FOUND'],
    ['DELETE', `/progreso/${curso}`, {}, 405, 'METHOD_NOT_ALLOWED'],
  ]) {
    const response = await request(method, url, { token, ...options });
    assert.equal(response.status, status);
    assert.equal(response.body.code, code);
  }
  assert.equal((await request('GET', `/progreso/${curso}`, sesion)).body, null);
  assert.equal((await request('GET', '/perfil', sesion)).body, null);
});
