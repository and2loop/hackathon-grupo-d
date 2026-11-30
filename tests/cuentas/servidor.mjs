import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { abrirBaseDeDatos } from '../../api/base-de-datos.js';
import { createApiServer } from '../../api/server.js';
import { createCoursesService, createHttpProgressStore } from '../../src/cursos/index.js';
import { createHomeService } from '../../src/inicio/index.js';
import { createLessonService } from '../../src/leccion/index.js';
import { createHttpProfileStore, createProfileService } from '../../src/perfil/index.js';
import { createHttpAttempts } from '../../src/test/attempts.js';

export async function conServidor(t, opciones = {}) {
  const directorio = await mkdtemp(join(tmpdir(), '480-cuentas-'));
  const ruta = join(directorio, 'academia.sqlite');
  let db = abrirBaseDeDatos(ruta);
  let server = createApiServer(db, opciones);
  t.after(async () => {
    db.close();
    await rm(directorio, { recursive: true, force: true });
  });

  // El servidor recibe el mismo evento que en HTTP. No se abre un puerto.
  function request(method, url, { token, body, rawBody, headers = {}, remoteAddress = '127.0.0.1' } = {}) {
    const chunks = rawBody !== undefined ? [Buffer.from(rawBody)]
      : body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
    const request = Object.assign(Readable.from(chunks), {
      method,
      url,
      socket: { remoteAddress },
      headers: {
        host: '127.0.0.1',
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
            const esJson = responseHeaders['content-type']?.startsWith('application/json');
            resolve({ status, body: esJson ? JSON.parse(data) : data, etag: responseHeaders.etag, headers: responseHeaders });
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
      server = createApiServer(db, opciones);
    },
  };
}

export function crearCliente(request, sesion) {
  const enviar = (studentId, { method, path, body, headers }) => {
    assert.equal(studentId, sesion.studentId);
    return request(method, path, { token: sesion.token, body, headers });
  };
  const progressStore = createHttpProgressStore(enviar);
  const profileStore = createHttpProfileStore(enviar);
  const courses = createCoursesService(progressStore);
  const attempts = createHttpAttempts(enviar);
  return {
    enviar,
    progressStore,
    profileStore,
    courses,
    attempts,
    home: createHomeService(courses),
    lesson: createLessonService(courses),
    profile: createProfileService({ courses, profileStore, assessments: attempts }),
  };
}
