import { createServer } from 'node:http';
import { course } from '../src/data/catalog.js';
import { createStudentStorage, etiqueta } from './almacenamiento.js';
import { createAccountsService } from './cuentas.js';
import { createAttemptsService } from './intentos.js';
import { crearModeloDemo } from './modelo-demo.js';
import { createTutorService } from './tutor.js';
import { createStatisticsService } from './estadisticas.js';
import { crearModeloResumenDemo } from './modelo-resumen-demo.js';
import { createSummaryService } from './resumen.js';
import { obtenerRecursoPanel, verificarAccesoLocal } from './panel.js';
import { ApiError } from './errores.js';
import { createCertificatesService } from './certificados.js';
import { createCompanyCertificatesService } from './certificados-empresa.js';
import { createCertificateRoutes, esRutaCertificadosAlumno } from './rutas-certificados.js';

const limiteJson = 64 * 1024;

/**
 * CORS: deja que la app en el navegador (`npx expo start --web`, otro origen) llame a la API.
 * Expo Go no lo necesita. Solo va en las rutas del alumno, que se autentican con un token
 * `Bearer` y no con cookies, así que `*` no da acceso a nada sin ese token. Las rutas solo
 * locales (`/panel`, `/estadisticas` y `/resumen`) no lo llevan: si lo llevaran, cualquier web
 * abierta en el portátil podría leer los recuentos desde `localhost`.
 */
const cabecerasCors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-Match, Idempotency-Key',
  'Access-Control-Expose-Headers': 'ETag',
  'Access-Control-Max-Age': '600',
};
const rutasDeLaApp = new Set(['/eventos', '/registro', '/login', '/perfil', '/intentos', '/tutor']);

/** @param {string} ruta */
function esRutaDeLaApp(ruta) {
  return rutasDeLaApp.has(ruta) || esRutaCertificadosAlumno(ruta) || /^\/progreso\/[^/]+$/.test(ruta);
}

/** @param {import('node:http').IncomingMessage} request @param {'objeto'|'lote'} [formato] */
async function leerJson(request, formato = 'objeto') {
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
    throw new ApiError(formato === 'lote' ? 'INVALID_EVENTS' : 'INVALID_BODY');
  }
  if (formato === 'objeto' && (!datos || typeof datos !== 'object' || Array.isArray(datos))) {
    throw new ApiError('INVALID_BODY');
  }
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
 * @param {{modelo?: import('./tutor.js').ModeloTutor|null,
 *   modeloResumen?: import('./resumen.js').ModeloResumen|null, claveCertificados?: string}} [opciones] Los modelos del tutor
 *   digital (`modelo`) y del resumen semanal (`modeloResumen`). Por defecto, los de demo
 *   (extractivos, 0 €). Pasa `null` para dejar su ruta sin modelo (`503 MODEL_NOT_DEFINED`) o el
 *   modelo real de IA local cuando exista.
 */
export function createApiServer(db, { modelo, modeloResumen, claveCertificados } = {}) {
  const accounts = createAccountsService(db);
  const storage = createStudentStorage(db);
  const attempts = createAttemptsService(db);
  const certificates = createCertificatesService(db, { storage, claveCifrado: claveCertificados });
  const company = createCompanyCertificatesService(db);
  const atenderCertificados = createCertificateRoutes({
    accounts, certificates, company, leerJson, responder, metodoNoAdmitido,
  });
  const statistics = createStatisticsService(db);
  const summary = createSummaryService({
    statistics,
    modelo: modeloResumen === undefined ? crearModeloResumenDemo() : modeloResumen,
  });
  const tutor = createTutorService(db, modelo === undefined ? crearModeloDemo() : modelo);

  /**
   * @param {import('node:http').IncomingMessage} request
   * @param {import('node:http').ServerResponse} response
   */
  async function atender(request, response) {
    const { pathname, searchParams } = new URL(request.url, 'http://localhost');
    const { method, headers } = request;

    if (esRutaDeLaApp(pathname)) {
      // Antes de nada, para que también los errores (401, 409…) lleguen a la app web.
      for (const [nombre, valor] of Object.entries(cabecerasCors)) response.setHeader(nombre, valor);
      if (method === 'OPTIONS') {
        request.resume();
        response.writeHead(204, {});
        return response.end();
      }
    }

    if (await atenderCertificados(pathname, request, response)) return;

    if (pathname === '/eventos') {
      if (method !== 'POST') return metodoNoAdmitido(response, 'POST');
      const datos = await leerJson(request, 'lote');
      return responder(response, 200, statistics.guardarEventos(datos, headers['idempotency-key']));
    }

    if (pathname === '/estadisticas') {
      verificarAccesoLocal(request);
      if (method !== 'GET') return metodoNoAdmitido(response, 'GET');
      return responder(response, 200, statistics.consultar(searchParams.get('desde')));
    }

    if (pathname === '/resumen') {
      verificarAccesoLocal(request);
      if (method !== 'GET') return metodoNoAdmitido(response, 'GET');
      return responder(response, 200, await summary.generar(searchParams.get('desde')));
    }

    const recursoPanel = obtenerRecursoPanel(pathname);
    if (recursoPanel) {
      verificarAccesoLocal(request);
      if (method !== 'GET') return metodoNoAdmitido(response, 'GET');
      response.writeHead(200, {
        'Content-Type': recursoPanel.tipo,
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        'X-Content-Type-Options': 'nosniff',
      });
      return response.end(recursoPanel.contenido);
    }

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
        const progreso = certificates.trackCompletion(studentId, courseId, () =>
          storage.writeProgress(studentId, courseId, datos, headers['if-match']));
        return responderRegistro(response, progreso);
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
        const intento = datos.kind === 'lesson'
          ? certificates.trackCompletion(studentId, course.id, () => attempts.saveAttempt(studentId, datos))
          : attempts.saveAttempt(studentId, datos);
        return responder(response, 201, intento);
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
      if (fallo.code === 'COMPANY_RATE_LIMIT') response.setHeader('Retry-After', '60');
      responder(response, fallo.status, { code: fallo.code, message: fallo.message, ...fallo.details });
    }
  });
}
