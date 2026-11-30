import { maxEventosPorLote, patronIdDeLote, validarEvento } from './eventos.js';

/** @typedef {import('./eventos.js').Evento} Evento */
/** @typedef {{id: string, eventos: Evento[]}} Lote */
/** @typedef {{pendientes: Evento[], lote: Lote|null}} Cola */
/** @typedef {{method: 'POST', path: '/eventos', headers: Record<string, string>, body: Evento[]}} Solicitud */
/** @typedef {(solicitud: Solicitud) => Promise<{status: number, body?: {guardados?: number}}>} Enviar */

const clave = '@480-academy/analitica/v1';
const mensajes = {
  INVALID_EVENT: 'El evento de analítica no es válido.',
  QUEUE_ERROR: 'No se ha podido guardar o leer la cola de analítica.',
  SEND_ERROR: 'No se ha podido enviar el lote de analítica.',
};

export class AnalyticsError extends Error {
  /** @param {keyof typeof mensajes} code @param {ErrorOptions} [options] */
  constructor(code, options) {
    super(mensajes[code], options);
    this.name = 'AnalyticsError';
    this.code = code;
  }
}

/**
 * Monta una cola por instalación. El transporte es independiente de la sesión.
 * @param {{storage: import('../cursos/storage.js').AsyncStorageBackend, enviar: Enviar, crearIdDeLote: () => string}} deps
 */
export function createAnalyticsService({ storage, enviar, crearIdDeLote }) {
  let escrituras = Promise.resolve();
  /** @type {Promise<{guardados: number}>|undefined} */
  let envio;
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let espera;

  /**
   * Serializa el acceso al almacén sin bloquear track durante una petición HTTP.
   * @template T
   * @param {(cola: Cola) => {resultado: T, siguiente?: Cola}} aplicar
   * @returns {Promise<T>}
   */
  function cambiarCola(aplicar) {
    const operacion = escrituras.then(async () => {
      try {
        const valor = await storage.getItem(clave);
        /** @type {Cola} */
        const cola = valor === null ? { pendientes: [], lote: null } : JSON.parse(valor);
        const { resultado, siguiente } = aplicar(cola);
        if (siguiente) await storage.setItem(clave, JSON.stringify(siguiente));
        return resultado;
      } catch (cause) {
        throw new AnalyticsError('QUEUE_ERROR', { cause });
      }
    });
    escrituras = operacion.then(() => {}, () => {});
    return operacion;
  }

  async function enviarPendientes() {
    let guardados = 0;
    for (;;) {
      const lote = await cambiarCola((cola) => {
        if (cola.lote || cola.pendientes.length === 0) return { resultado: cola.lote };
        const id = crearIdDeLote();
        if (!patronIdDeLote.test(id)) throw new Error('El lote necesita un UUID v4 aleatorio.');
        const nuevo = { id, eventos: cola.pendientes.slice(0, maxEventosPorLote) };
        return {
          resultado: nuevo,
          siguiente: { lote: nuevo, pendientes: cola.pendientes.slice(maxEventosPorLote) },
        };
      });
      if (!lote) return { guardados };

      try {
        const respuesta = await enviar({
          method: 'POST', path: '/eventos', body: lote.eventos,
          headers: { 'Idempotency-Key': lote.id },
        });
        if (respuesta.status !== 200 || respuesta.body?.guardados !== lote.eventos.length) {
          throw new Error('El servidor no confirmó el lote completo.');
        }
      } catch (cause) {
        throw new AnalyticsError('SEND_ERROR', { cause });
      }

      await cambiarCola((cola) => ({ resultado: null, siguiente: { ...cola, lote: null } }));
      guardados += lote.eventos.length;
    }
  }

  function flush() {
    clearTimeout(espera);
    espera = undefined;
    envio ??= enviarPendientes().finally(() => { envio = undefined; });
    return envio;
  }

  return {
    /** @param {Evento} evento */
    async track(evento) {
      const validado = validarEvento(evento);
      if (!validado) throw new AnalyticsError('INVALID_EVENT');
      await cambiarCola((cola) => ({
        resultado: null, siguiente: { ...cola, pendientes: [...cola.pendientes, validado] },
      }));
      espera ??= setTimeout(() => void flush().catch(() => {}), 1000);
    },
    flush,
  };
}
