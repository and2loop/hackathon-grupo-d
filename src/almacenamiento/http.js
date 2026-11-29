/**
 * @typedef {Object} SolicitudHttp
 * @property {'GET'|'PUT'|'DELETE'} method
 * @property {string} path
 * @property {unknown} [body]
 * @property {Record<string, string>} [headers]
 */

/** @typedef {{status: number, body: any, etag?: string|null}} RespuestaHttp */
/**
 * Transporte ligado a la sesión. El studentId local sirve para comprobar la sesión
 * activa. La API identifica al alumno por el token.
 * @typedef {(studentId: string, solicitud: SolicitudHttp) => Promise<RespuestaHttp>} Enviar
 */

/** @type {WeakMap<Enviar, Map<string, Promise<unknown>>>} */
const pendientesPorTransporte = new WeakMap();

/** @param {RespuestaHttp} respuesta */
function aceptar(respuesta) {
  if (respuesta.status >= 200 && respuesta.status < 300) return respuesta.body;
  const error = new Error(respuesta.body?.message ?? 'No se ha podido acceder al registro.');
  error.code = respuesta.body?.code ?? 'STORAGE_ERROR';
  throw error;
}

/** @param {Enviar} enviar */
export function createHttpRecords(enviar) {
  let pendientes = pendientesPorTransporte.get(enviar);
  if (!pendientes) {
    pendientes = new Map();
    pendientesPorTransporte.set(enviar, pendientes);
  }

  /**
   * @template T
   * @param {string} studentId
   * @param {string} path
   * @param {() => Promise<T>} ejecutar
   */
  function encolar(studentId, path, ejecutar) {
    const clave = JSON.stringify([studentId, path]);
    const operacion = (pendientes.get(clave) ?? Promise.resolve()).then(ejecutar);
    const resuelta = operacion.catch(() => {});
    pendientes.set(clave, resuelta);
    return operacion.finally(() => {
      if (pendientes.get(clave) === resuelta) pendientes.delete(clave);
    });
  }

  return {
    /** @param {string} studentId @param {string} path */
    async read(studentId, path) {
      return aceptar(await enviar(studentId, { method: 'GET', path }));
    },

    /**
     * @template T
     * @param {string} studentId
     * @param {string} path
     * @param {(current: T|null) => T} change
     */
    update(studentId, path, change) {
      return encolar(studentId, path, async () => {
        for (let intento = 1; ; intento += 1) {
          const lectura = await enviar(studentId, { method: 'GET', path });
          const current = aceptar(lectura);
          const next = change(current);
          if (next === current) return current;
          if (!lectura.etag) throw new Error('El servidor no devolvió la versión del registro.');

          const escritura = await enviar(studentId, {
            method: 'PUT',
            path,
            body: next,
            headers: { 'If-Match': lectura.etag },
          });
          if (escritura.status !== 412 || intento === 3) return aceptar(escritura);
        }
      });
    },

    /** @param {string} studentId @param {string} path */
    remove(studentId, path) {
      return encolar(studentId, path, async () =>
        aceptar(await enviar(studentId, { method: 'DELETE', path })));
    },
  };
}
