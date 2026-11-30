import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';
import { validarNombreAcreditado } from './certificados.js';
import { separarCodigoFirmado, verificarFirmaCertificado } from './firmas-certificados.js';

/** @param {import('node:sqlite').DatabaseSync} db */
export function createCompanyCertificatesService(db) {
  const permiso = db.prepare('SELECT 1 FROM administradores_empresa WHERE student_id = ? LIMIT 1');
  const verificar = db.prepare(`
    SELECT c.id, c.course_id AS courseId, c.edition, c.issuer, c.holder_name AS holderName,
      c.title, c.issued_at AS issuedAt, c.completed_at AS completedAt, c.code, c.status,
      f.public_key_hash AS huella, f.signature AS firma
    FROM certificados AS c JOIN firmas_certificados AS f ON f.certificado_id = c.id
    WHERE c.code = ? AND EXISTS (
      SELECT 1 FROM empleados_empresa AS e
      JOIN administradores_empresa AS a ON a.empresa_id = e.empresa_id
      WHERE a.student_id = ? AND e.student_id = c.student_id
    )
  `);

  /** @param {string} studentId */
  function assertAdministrator(studentId) {
    if (!permiso.get(studentId)) throw new ApiError('COMPANY_ACCESS_REQUIRED');
  }

  return {
    assertAdministrator,

    /** @param {string} studentId @param {unknown} codigo */
    async verify(studentId, codigo) {
      assertAdministrator(studentId);
      const partes = separarCodigoFirmado(codigo);
      const resultado = partes && verificar.get(partes[1], studentId);
      if (!resultado || !verificarFirmaCertificado(
        /** @type {import('./certificados.js').Certificado} */ (resultado), partes[2], resultado.huella, resultado.firma,
      )) {
        throw new ApiError('CERTIFICATE_NOT_AVAILABLE');
      }
      const { issuer, holderName, title, completedAt, issuedAt, status } = resultado;
      return { issuer, holderName, title, completedAt, issuedAt, status };
    },
  };
}

/** @param {import('node:sqlite').DatabaseSync} db */
export function createCompanyRegistry(db) {
  const crearEmpresa = db.prepare('INSERT INTO empresas (id, nombre) VALUES (?, ?)');
  const buscarEmpresa = db.prepare('SELECT 1 FROM empresas WHERE id = ?');
  const buscarCuenta = db.prepare('SELECT student_id, nombre FROM cuentas WHERE usuario = ?');
  const actualizarNombre = db.prepare('UPDATE cuentas SET nombre = ? WHERE student_id = ?');
  const certificados = db.prepare(`
    SELECT id, course_id AS courseId, edition, issued_at AS issuedAt, status
    FROM certificados WHERE student_id = ? ORDER BY rowid DESC
  `);
  const administradores = {
    alta: db.prepare('INSERT OR IGNORE INTO administradores_empresa (student_id, empresa_id) VALUES (?, ?)'),
    baja: db.prepare('DELETE FROM administradores_empresa WHERE student_id = ? AND empresa_id = ?'),
  };
  const empleados = {
    alta: db.prepare('INSERT OR IGNORE INTO empleados_empresa (student_id, empresa_id) VALUES (?, ?)'),
    baja: db.prepare('DELETE FROM empleados_empresa WHERE student_id = ? AND empresa_id = ?'),
  };

  /** @param {string} usuario */
  function cuenta(usuario) {
    const resultado = buscarCuenta.get(usuario.trim().normalize('NFC').toLowerCase());
    if (!resultado) throw new Error('La cuenta indicada no existe.');
    return resultado;
  }

  return {
    /** @param {string} id @param {string} nombre */
    async addCompany(id, nombre) {
      if (!/^[a-z0-9-]{1,64}$/.test(id) || !nombre.trim() || Buffer.byteLength(nombre) > 160) {
        throw new Error('Introduce un identificador y un nombre válidos para la empresa.');
      }
      enTransaccion(db, () => {
        if (buscarEmpresa.get(id)) throw new Error('La empresa ya existe.');
        crearEmpresa.run(id, nombre.trim());
      });
    },

    /** @param {'administrador'|'empleado'} rol @param {'alta'|'baja'} operacion
     * @param {string} usuario @param {string} empresaId @param {string} [nombreValidado] */
    async changeAssignment(rol, operacion, usuario, empresaId, nombreValidado) {
      enTransaccion(db, () => {
        if (!buscarEmpresa.get(empresaId)) throw new Error('La empresa indicada no existe.');
        const { student_id, nombre } = cuenta(usuario);
        if (rol === 'empleado' && operacion === 'alta' && nombreValidado?.trim() !== nombre) {
          throw new Error('El nombre validado debe coincidir con el de la cuenta.');
        }
        const asignaciones = rol === 'empleado' ? empleados : administradores;
        asignaciones[operacion].run(student_id, empresaId);
      });
    },

    /** @param {string} usuario @param {string} nombre */
    async updateHolderName(usuario, nombre) {
      const nombreValidado = validarNombreAcreditado(nombre);
      enTransaccion(db, () => actualizarNombre.run(nombreValidado, cuenta(usuario).student_id));
    },

    /** @param {string} usuario */
    async listForIssuer(usuario) {
      return certificados.all(cuenta(usuario).student_id);
    },
  };
}
