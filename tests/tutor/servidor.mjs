import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { abrirBaseDeDatos } from '../../api/base-de-datos.js';
import { createApiServer } from '../../api/server.js';
import { createTutorService } from '../../src/tutor/index.js';
import { createAsyncStorageConversationStore } from '../../src/tutor/storage.js';

const registro = { usuario: 'tutor-prueba', contraseña: 'secreta-tutor', nombre: 'Ángela Tutor' };

/**
 * Servidor real en memoria (no abre puerto) con el catálogo y las transcripciones cargados.
 * @param {{modelo?: unknown}} [opciones]
 */
export async function conServidor(t, { modelo } = {}) {
  const directorio = await mkdtemp(join(tmpdir(), '480-tutor-'));
  const ruta = join(directorio, 'academia.sqlite');
  let db = abrirBaseDeDatos(ruta);
  let server = createApiServer(db, { modelo });
  t.after(async () => {
    db.close();
    await rm(directorio, { recursive: true, force: true });
  });

  /** @param {'GET'|'POST'|'PUT'|'DELETE'} method @param {string} url */
  function request(method, url, { token, body, headers = {} } = {}) {
    const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
    const peticion = Object.assign(Readable.from(chunks), {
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
      server.emit('request', peticion, {
        setHeader(name, value) { responseHeaders[name.toLowerCase()] = value; },
        writeHead(code, cabeceras) {
          status = code;
          for (const [name, value] of Object.entries(cabeceras)) this.setHeader(name, value);
        },
        end(data) {
          try {
            resolve({ status, body: JSON.parse(data), headers: responseHeaders });
          } catch (error) {
            reject(error);
          }
        },
      });
    });
  }

  return { request, ruta };
}

/**
 * Registro de un alumno en el servidor de la prueba.
 * @param {(method: string, url: string, options?: object) => Promise<{status: number, body: any}>} request
 * @param {string} [usuario]
 */
export async function crearSesion(request, usuario = registro.usuario) {
  const creada = await request('POST', '/registro', { body: { ...registro, usuario } });
  assert.equal(creada.status, 201);
  return { token: creada.body.token, studentId: creada.body.studentId };
}

/**
 * Transporte de la app hacia la API, con un contador de llamadas para comprobar
 * cuántas veces se ha preguntado y con qué alumno.
 * @param {(method: string, url: string, options?: object) => Promise<{status: number, body: any}>} request
 */
export function transporte(request, sesion) {
  const enviar = (studentId, { method, path, body, headers }) => {
    enviar.llamadas += 1;
    enviar.studentIds.push(studentId);
    enviar.ultimo = body;
    return request(method, path, { token: sesion.token, body, headers });
  };
  enviar.llamadas = 0;
  enviar.studentIds = [];
  enviar.ultimo = null;
  return enviar;
}

/** @param {string} [usuario] */
export function memoria() {
  const entries = new Map();
  return {
    async getItem(key) { return entries.get(key) ?? null; },
    async setItem(key, value) { entries.set(key, value); },
    async removeItem(key) { entries.delete(key); },
  };
}

/** Servicio del tutor tal como lo monta la app, con la API real detrás. */
export function crearTutor(request, sesion, backend = memoria()) {
  const enviar = transporte(request, sesion);
  const store = createAsyncStorageConversationStore(backend);
  return { tutor: createTutorService({ store, send: enviar }), enviar, store, backend };
}
