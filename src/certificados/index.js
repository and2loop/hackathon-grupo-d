import { academyApiPrivacy } from '../almacenamiento/privacy.js';

/** @typedef {{id: string, courseId: string, edition: string, issuer: string, holderName: string,
 *   title: string, issuedAt: string, completedAt: string|null, code: string, publicKey: string, status: 'vigente'|'revocado'}} Certificate */
/** @typedef {{id: string, title: string, reason: 'confirmation'|'passed_test'}} PendingLesson */
/** @typedef {{method: 'GET'|'POST', path: string, body?: {courseId: string}}} Request */
/** @typedef {(studentId: string, request: Request) => Promise<import('../almacenamiento/http.js').RespuestaHttp>} Send */

const mensajes = {
  CERTIFICATE_NAME_REQUIRED: 'Para emitir el certificado, pide a 480 Academy que compruebe tu nombre y apellidos.',
  CERTIFICATES_UNAVAILABLE: 'El servicio de certificados no está disponible.',
  CERTIFICATE_NOT_AVAILABLE: 'Certificado no disponible',
  CERTIFICATES_ERROR: 'No se ha podido acceder a los certificados. Inténtalo de nuevo.',
  UNAUTHORIZED: 'Vuelve a entrar con tu cuenta para continuar.',
};

export class CertificatesError extends Error {
  /** @param {keyof typeof mensajes} code */
  constructor(code) {
    super(mensajes[code]);
    this.name = 'CertificatesError';
    this.code = code;
  }
}

/** @param {unknown} fecha */
function esFechaUtc(fecha) {
  return typeof fecha === 'string' && Number.isFinite(Date.parse(fecha)) &&
    new Date(fecha).toISOString() === fecha;
}

/** @param {any} certificado @returns {Certificate} */
function validarDetalle(certificado) {
  if (!certificado || !['id', 'courseId', 'edition', 'issuer', 'holderName', 'title', 'code'].every(
    (campo) => typeof certificado[campo] === 'string' && certificado[campo].trim(),
  ) || !/^[A-Za-z0-9_-]{22}$/.test(certificado.code) || typeof certificado.publicKey !== 'string' ||
      !/^[A-Za-z0-9_-]{59}$/.test(certificado.publicKey) ||
      !esFechaUtc(certificado.issuedAt) || (certificado.completedAt !== null && !esFechaUtc(certificado.completedAt)) ||
      !['vigente', 'revocado'].includes(certificado.status)) {
    throw new CertificatesError('CERTIFICATES_ERROR');
  }

  const { id, courseId, edition, issuer, holderName, title, issuedAt, completedAt, code, publicKey, status } = certificado;
  return { id, courseId, edition, issuer, holderName, title, issuedAt, completedAt, code, publicKey, status };
}

/** @param {Send} send */
export function createHttpCertificates(send) {
  /** @param {string} studentId @param {Request} solicitud */
  async function solicitar(studentId, solicitud) {
    let respuesta;
    try {
      respuesta = await send(studentId, solicitud);
    } catch {
      throw new CertificatesError('CERTIFICATES_ERROR');
    }
    const { status, body } = respuesta;
    if (status === 400 && body?.code === 'CERTIFICATE_NAME_REQUIRED') {
      throw new CertificatesError('CERTIFICATE_NAME_REQUIRED');
    }
    if (status === 401) throw new CertificatesError('UNAUTHORIZED');
    if (status === 404 && body?.code === 'CERTIFICATE_NOT_AVAILABLE') {
      throw new CertificatesError('CERTIFICATE_NOT_AVAILABLE');
    }
    if (status === 501 || status === 503 || (status === 404 && body?.code === 'NOT_FOUND')) {
      throw new CertificatesError('CERTIFICATES_UNAVAILABLE');
    }
    return respuesta;
  }

  return {
    privacy: {
      storage: academyApiPrivacy.storage,
      recipients: [
        ...academyApiPrivacy.recipients,
        'Un administrador autorizado de tu empresa, mientras estés vinculado y consulte con tu código.',
      ],
    },

    /** @param {string} studentId
     * @returns {Promise<{id: string, studentId: string, title: string, issuedAt: string}[]>} */
    async listIssuedCertificates(studentId) {
      const { status, body } = await solicitar(studentId, { method: 'GET', path: '/certificados' });
      if (status !== 200 || !Array.isArray(body)) throw new CertificatesError('CERTIFICATES_ERROR');
      return body.map((certificado) => {
        if (!certificado || typeof certificado.id !== 'string' || typeof certificado.title !== 'string' ||
            !esFechaUtc(certificado.issuedAt)) throw new CertificatesError('CERTIFICATES_ERROR');
        return { id: certificado.id, title: certificado.title, issuedAt: certificado.issuedAt.slice(0, 10), studentId };
      });
    },

    /** @param {string} studentId @param {string} id */
    async getCertificate(studentId, id) {
      const { status, body } = await solicitar(studentId, { method: 'GET', path: `/certificados/${encodeURIComponent(id)}` });
      if (status !== 200) throw new CertificatesError('CERTIFICATES_ERROR');
      return validarDetalle(body);
    },

    /** @param {string} studentId @param {string} courseId
     * @returns {Promise<{status: 'issued', created: boolean, certificate: Certificate} |
     *   {status: 'pending', enrolled: boolean, pendingLessons: PendingLesson[]}>} */
    async obtainCertificate(studentId, courseId) {
      const { status, body } = await solicitar(studentId, { method: 'POST', path: '/certificados', body: { courseId } });
      if (status === 200 || status === 201) {
        return { status: 'issued', created: status === 201, certificate: validarDetalle(body) };
      }
      if (status === 409 && body?.code === 'COURSE_INCOMPLETE' && typeof body.enrolled === 'boolean' &&
          Array.isArray(body.pendingLessons) && body.pendingLessons.every((leccion) =>
            leccion && typeof leccion.id === 'string' && typeof leccion.title === 'string' &&
            ['confirmation', 'passed_test'].includes(leccion.reason))) {
        return { status: 'pending', enrolled: body.enrolled, pendingLessons: body.pendingLessons };
      }
      throw new CertificatesError('CERTIFICATES_ERROR');
    },
  };
}
