import { readFileSync } from 'node:fs';
import { ApiError } from './errores.js';

const recursos = new Map([
  ['/empresa/verificar', ['verificar.html', 'text/html']],
  ['/empresa/verificar.js', ['verificar.js', 'text/javascript']],
  ['/empresa/verificar.css', ['verificar.css', 'text/css']],
].map(([ruta, [archivo, tipo]]) => [ruta, {
  tipo, contenido: readFileSync(new URL(`./empresa-web/${archivo}`, import.meta.url)),
}]));

/** @param {number} maximo */
function limitarPorMinuto(maximo) {
  const consultas = new Map();
  let vence = 0;
  /** @param {string} clave */
  return function limitar(clave) {
    const ahora = Date.now();
    if (ahora >= vence) {
      consultas.clear();
      vence = ahora + 60_000;
    }
    const total = consultas.get(clave) ?? 0;
    if (total >= maximo) throw new ApiError('COMPANY_RATE_LIMIT');
    consultas.set(clave, total + 1);
  };
}

/** @param {string} ruta */
export function esRutaCertificadosAlumno(ruta) {
  return /^\/certificados(?:\/[^/]+)?$/.test(ruta);
}

/** @param {{
 *   accounts: ReturnType<typeof import('./cuentas.js').createAccountsService>,
 *   certificates: ReturnType<typeof import('./certificados.js').createCertificatesService>,
 *   company: ReturnType<typeof import('./certificados-empresa.js').createCompanyCertificatesService>,
 *   leerJson: (request: import('node:http').IncomingMessage) => Promise<Record<string, unknown>>,
 *   responder: (response: import('node:http').ServerResponse, status: number, data: unknown) => void,
 *   metodoNoAdmitido: (response: import('node:http').ServerResponse, allow: string) => never
 * }} dependencias */
export function createCertificateRoutes({ accounts, certificates, company, leerJson, responder, metodoNoAdmitido }) {
  const limitarAcceso = limitarPorMinuto(30);
  const limitarConsultas = limitarPorMinuto(30);

  /** @param {string} ruta @param {import('node:http').IncomingMessage} request
   * @param {import('node:http').ServerResponse} response */
  return async function atenderCertificados(ruta, request, response) {
    const { method, headers } = request;
    if (esRutaCertificadosAlumno(ruta)) {
      const studentId = accounts.authenticate(headers.authorization);
      if (ruta === '/certificados') {
        if (method === 'GET') responder(response, 200, await certificates.list(studentId));
        else if (method === 'POST') {
          const { courseId } = await leerJson(request);
          const { created, certificate } = await certificates.issue(studentId, courseId);
          responder(response, created ? 201 : 200, certificate);
        } else metodoNoAdmitido(response, 'GET, POST');
      } else {
        if (method !== 'GET') metodoNoAdmitido(response, 'GET');
        responder(response, 200, await certificates.get(studentId, ruta.slice('/certificados/'.length)));
      }
      return true;
    }

    const recurso = recursos.get(ruta);
    if (recurso) {
      if (method !== 'GET') metodoNoAdmitido(response, 'GET');
      if (ruta === '/empresa/verificar' && headers.authorization) {
        company.assertAdministrator(accounts.authenticate(headers.authorization));
      }
      response.writeHead(200, {
        'Content-Type': `${recurso.tipo}; charset=utf-8`,
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(recurso.contenido);
      return true;
    }

    if (ruta === '/empresa/sesion') {
      if (method !== 'POST') metodoNoAdmitido(response, 'POST');
      limitarAcceso(request.socket.remoteAddress ?? '');
      const datos = await leerJson(request);
      const { token } = await accounts.login(datos, company.assertAdministrator);
      responder(response, 200, { token });
      return true;
    }

    if (ruta === '/empresa/verificaciones') {
      if (method !== 'POST') metodoNoAdmitido(response, 'POST');
      const studentId = accounts.authenticate(headers.authorization);
      company.assertAdministrator(studentId);
      limitarConsultas(studentId);
      const { codigo } = await leerJson(request);
      responder(response, 200, await company.verify(studentId, codigo));
      return true;
    }

    return false;
  };
}
