import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';

const derivarClave = promisify(scrypt);
const salSinCuenta = randomBytes(16);
const duracionSesion = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

/** @param {unknown} texto @param {number} maximo */
function validarTexto(texto, maximo) {
  if (typeof texto !== 'string' || !texto.trim() || Buffer.byteLength(texto) > maximo) {
    throw new ApiError('INVALID_ACCOUNT');
  }
  return texto;
}

/** @param {import('node:sqlite').DatabaseSync} db */
export function createAccountsService(db) {
  const insertarCuenta = db.prepare(`
    INSERT INTO cuentas (student_id, usuario, nombre, sal, hash) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (usuario) DO NOTHING
  `);
  const buscarCuenta = db.prepare('SELECT student_id, nombre, sal, hash FROM cuentas WHERE usuario = ?');
  const insertarSesion = db.prepare('INSERT INTO sesiones (token_hash, student_id, expira) VALUES (?, ?, ?)');
  const borrarSesionesVencidas = db.prepare('DELETE FROM sesiones WHERE expira <= ?');
  const buscarSesion = db.prepare('SELECT student_id FROM sesiones WHERE token_hash = ? AND expira > ?');

  /** @param {string} studentId @param {string} nombre */
  function abrirSesion(studentId, nombre) {
    const token = randomBytes(32).toString('base64url');
    const ahora = Date.now();
    borrarSesionesVencidas.run(ahora);
    insertarSesion.run(hashToken(token), studentId, ahora + duracionSesion);
    return { token, studentId, nombre };
  }

  return {
    /** @param {{usuario?: unknown, contraseña?: unknown, nombre?: unknown}} datos */
    async register({ usuario, contraseña, nombre }) {
      const login = validarTexto(usuario, 100).trim().normalize('NFC').toLowerCase();
      const nombreVisible = validarTexto(nombre, 160).trim();
      const clave = validarTexto(contraseña, 256);
      const studentId = randomUUID();
      const sal = randomBytes(16);
      const hash = await derivarClave(clave, sal, 64);
      return enTransaccion(db, () => {
        if (!insertarCuenta.run(studentId, login, nombreVisible, sal, hash).changes) {
          throw new ApiError('USER_EXISTS');
        }
        return abrirSesion(studentId, nombreVisible);
      });
    },

    /** @param {{usuario?: unknown, contraseña?: unknown}} datos */
    async login({ usuario, contraseña }) {
      const login = validarTexto(usuario, 100).trim().normalize('NFC').toLowerCase();
      const clave = validarTexto(contraseña, 256);
      const cuenta = buscarCuenta.get(login);
      const hash = await derivarClave(clave, cuenta?.sal ?? salSinCuenta, 64);
      if (!cuenta || !timingSafeEqual(hash, cuenta.hash)) throw new ApiError('INVALID_CREDENTIALS');
      return enTransaccion(db, () => abrirSesion(cuenta.student_id, cuenta.nombre));
    },

    /** @param {string|undefined} authorization @returns {string} */
    authenticate(authorization) {
      const match = /^Bearer ([\w-]{43})$/i.exec(authorization ?? '');
      if (!match) throw new ApiError('UNAUTHORIZED');
      const session = buscarSesion.get(hashToken(match[1]), Date.now());
      if (!session) throw new ApiError('UNAUTHORIZED');
      return session.student_id;
    },
  };
}
