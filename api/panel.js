import { readFileSync } from 'node:fs';
import { ApiError } from './errores.js';

const recursos = new Map([
  ['/panel', ['index.html', 'text/html; charset=utf-8']],
  ['/panel/estilos.css', ['estilos.css', 'text/css; charset=utf-8']],
  ['/panel/actualizar.js', ['actualizar.js', 'text/javascript; charset=utf-8']],
].map(([ruta, [archivo, tipo]]) => [
  ruta, { tipo, contenido: readFileSync(new URL(`./panel/${archivo}`, import.meta.url), 'utf8') },
]));

const direccionesLocales = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const hostLocal = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/** @param {string} ruta */
export function obtenerRecursoPanel(ruta) {
  return recursos.get(ruta);
}

/** @param {import('node:http').IncomingMessage} request */
export function verificarAccesoLocal(request) {
  if (!direccionesLocales.has(request.socket?.remoteAddress) || !hostLocal.test(request.headers.host ?? '')) {
    throw new ApiError('PANEL_LOCAL_ONLY');
  }
}
