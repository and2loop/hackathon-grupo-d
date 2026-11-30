import {
  createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey,
  generateKeyPairSync, randomBytes, sign, timingSafeEqual, verify,
} from 'node:crypto';
import { ApiError } from './errores.js';

/** @typedef {import('./certificados.js').Certificado} Certificado */

const tipoClave = { type: 'spki', format: 'der' };
const formatoCodigo = /^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{59})$/;

/** @param {unknown} codigo */
export function separarCodigoFirmado(codigo) {
  return typeof codigo === 'string' ? formatoCodigo.exec(codigo.trim()) : null;
}

/** @param {Certificado} certificado */
function datosFirmados({ id, courseId, edition, issuer, holderName, title, completedAt, issuedAt, code }) {
  // Se firma una secuencia con orden fijo. La vigencia se consulta en línea.
  return Buffer.from(JSON.stringify([
    '480-certificado-v1', id, courseId, edition, issuer, holderName, title, completedAt, issuedAt, code,
  ]));
}

/** @param {Uint8Array} clavePublica */
function huella(clavePublica) {
  return createHash('sha256').update(clavePublica).digest();
}

/** @param {Certificado} certificado @param {string} clave @param {Uint8Array} referencia
 *  @param {Uint8Array} firma */
export function verificarFirmaCertificado(certificado, clave, referencia, firma) {
  const der = Buffer.from(clave, 'base64url');
  if (der.toString('base64url') !== clave || referencia.length !== 32 || !timingSafeEqual(huella(der), referencia)) {
    return false;
  }
  try {
    const publica = createPublicKey({ ...tipoClave, key: der });
    return publica.asymmetricKeyType === 'ed25519' && verify(null, datosFirmados(certificado), publica, firma);
  } catch {
    return false;
  }
}

/** @param {import('node:sqlite').DatabaseSync} db @param {string|undefined} claveCifrado */
export function createCertificateSignatures(db, claveCifrado) {
  const clave = /^[a-fA-F0-9]{64}$/.test(claveCifrado ?? '') ? Buffer.from(claveCifrado, 'hex') : null;
  const buscar = db.prepare('SELECT private_key FROM firmas_certificados WHERE certificado_id = ?');
  const insertar = db.prepare(`
    INSERT INTO firmas_certificados (certificado_id, private_key, public_key_hash, signature) VALUES (?, ?, ?, ?)
  `);

  /** @param {Certificado} certificado */
  function publicar(certificado) {
    if (!clave) throw new ApiError('CERTIFICATE_SIGNING_UNAVAILABLE');
    const { id } = certificado;
    const aad = Buffer.from(id);
    const existente = buscar.get(id);
    if (existente) {
      const sobre = Buffer.from(existente.private_key);
      const descifrar = createDecipheriv('aes-256-gcm', clave, sobre.subarray(0, 12));
      descifrar.setAAD(aad);
      descifrar.setAuthTag(sobre.subarray(12, 28));
      const pkcs8 = Buffer.concat([descifrar.update(sobre.subarray(28)), descifrar.final()]);
      try {
        const privada = createPrivateKey({ key: pkcs8, type: 'pkcs8', format: 'der' });
        return createPublicKey(privada).export(tipoClave).toString('base64url');
      } finally {
        pkcs8.fill(0);
      }
    }

    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const publica = publicKey.export(tipoClave);
    const iv = randomBytes(12);
    const cifrar = createCipheriv('aes-256-gcm', clave, iv);
    cifrar.setAAD(aad);
    const privada = privateKey.export({ type: 'pkcs8', format: 'der' });
    try {
      const cifrada = Buffer.concat([cifrar.update(privada), cifrar.final()]);
      const sobre = Buffer.concat([iv, cifrar.getAuthTag(), cifrada]);
      insertar.run(id, sobre, huella(publica), sign(null, datosFirmados(certificado), privateKey));
      return publica.toString('base64url');
    } finally {
      privada.fill(0);
    }
  }

  return { publicar };
}
