import { createServer } from 'node:http';
import { course } from '../src/data/catalog.js';
import { createStudentStorage, etiqueta } from './almacenamiento.js';
import { createAccountsService } from './cuentas.js';
import { createAttemptsService } from './intentos.js';
import { crearModeloDemo } from './modelo-demo.js';
import { createTutorService } from './tutor.js';
import { ApiError } from './errores.js';

const limiteJson = 64 * 1024;

/** @param {import('node:http').IncomingMessage} request */
async function leerJson(request) {
  const bloques = [];
  let bytes = 0;
  for await (const bloque of request.iterator({ destroyOnReturn: false })) {
    bytes += bloque.length;
    if (bytes > limiteJson) throw new ApiError('BODY_TOO_LARGE');
    bloques.push(bloque);
  }

  let datos;
  try {
    datos = JSON.parse(Buffer.concat(bloques).toString('utf8'));
  } catch {
    throw new ApiError('INVALID_BODY');
  }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new ApiError('INVALID_BODY');
  return datos;
}

/** @param {import('node:http').ServerResponse} response @param {number} status @param {unknown} data */
function responder(response, status, data) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(data));
}

/** @param {import('node:http').ServerResponse} response @param {unknown} registro */
function responderRegistro(response, registro) {
  response.setHeader('ETag', etiqueta(registro));
  responder(response, 200, registro);
}

/** @param {import('node:http').ServerResponse} response @param {string} allow */
function metodoNoAdmitido(response, allow) {
  response.setHeader('Allow', allow);
  throw new ApiError('METHOD_NOT_ALLOWED');
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{modelo?: import('./tutor.js').ModeloTutor|null}} [opciones] `modelo` por defecto es el de
 *   demo (extractivo, 0 €). Pasa `null` para dejar `POST /tutor` sin modelo (`503 MODEL_NOT_DEFINED`)
 *   o el modelo real de IA local cuando exista.
 */
export function createApiServer(db, { modelo } = {}) {
  const accounts = createAccountsService(db);
  const storage = createStudentStorage(db);
  const attempts = createAttemptsService(db);
  const tutor = createTutorService(db, modelo === undefined ? crearModeloDemo() : modelo);

  /**
   * @param {import('node:http').IncomingMessage} request
   * @param {import('node:http').ServerResponse} response
   */
  async function atender(request, response) {
    const { pathname, searchParams } = new URL(request.url, 'http://localhost');
    const { method, headers } = request;

    if (pathname === '/registro' || pathname === '/login') {
      if (method !== 'POST') return metodoNoAdmitido(response, 'POST');
      const datos = await leerJson(request);
      if (pathname === '/registro') return responder(response, 201, await accounts.register(datos));
      return responder(response, 200, await accounts.login(datos));
    }

    const rutaProgreso = /^\/progreso\/([^/]+)$/.exec(pathname);
    if (rutaProgreso) {
      const studentId = accounts.authenticate(headers.authorization);
      const courseId = rutaProgreso[1];
      if (courseId !== course.id) throw new ApiError('COURSE_NOT_FOUND');

      if (method === 'GET') return responderRegistro(response, storage.readProgress(studentId, courseId));
      if (method === 'PUT') {
        const datos = await leerJson(request);
        return responderRegistro(response, storage.writeProgress(studentId, courseId, datos, headers['if-match']));
      }
      return metodoNoAdmitido(response, 'GET, PUT');
    }

    if (pathname === '/perfil') {
      const studentId = accounts.authenticate(headers.authorization);
      if (method === 'GET') return responderRegistro(response, storage.readProfile(studentId));
      if (method === 'PUT') {
        const datos = await leerJson(request);
        return responderRegistro(response, storage.writeProfile(studentId, datos, headers['if-match']));
      }
      if (method === 'DELETE') return responder(response, 200, storage.removeProfile(studentId));
      return metodoNoAdmitido(response, 'GET, PUT, DELETE');
    }

    if (pathname === '/intentos') {
      const studentId = accounts.authenticate(headers.authorization);
      if (method === 'GET') return responder(response, 200, attempts.listAttempts(studentId, searchParams.get('lessonId')));
      if (method === 'POST') {
        const datos = await leerJson(request);
        return responder(response, 201, attempts.saveAttempt(studentId, datos));
      }
      return metodoNoAdmitido(response, 'GET, POST');
    }

    if (pathname === '/tutor') {
      const studentId = accounts.authenticate(headers.authorization);
      if (method !== 'POST') return metodoNoAdmitido(response, 'POST');
      const datos = await leerJson(request);
      return responder(response, 200, await tutor.ask(studentId, datos));
    }

    throw new ApiError('NOT_FOUND');
  }

  return createServer(async (request, response) => {
    try {
      await atender(request, response);
    } catch (error) {
      if (request.aborted || response.destroyed) return;
      request.resume();
      const fallo = error instanceof ApiError ? error : new ApiError('INTERNAL_ERROR');
      if (fallo.code === 'UNAUTHORIZED') response.setHeader('WWW-Authenticate', 'Bearer');
      responder(response, fallo.status, { code: fallo.code, message: fallo.message });
    }
  });
}
