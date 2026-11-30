import './catalog-loader.mjs';
import { abrirBaseDeDatosApi } from './base-de-datos.js';

const { createStudentStorage } = await import('./almacenamiento.js');
const { createCertificatesService } = await import('./certificados.js');
const { createCompanyRegistry } = await import('./certificados-empresa.js');

const [operacion, ...args] = process.argv.slice(2);
const ayuda = `Uso: node api/gestionar-certificados.mjs <operación>
  crear-empresa <empresa-id> <nombre-empresa>
  alta-administrador <usuario> <empresa-id>
  baja-administrador <usuario> <empresa-id>
  alta-empleado <usuario> <empresa-id> <nombre-validado>
  baja-empleado <usuario> <empresa-id>
  acreditar-nombre <usuario> <nombre-y-apellidos>
  listar <usuario>
  revocar <certificado-id>
  sustituir <certificado-id> <nombre-acreditado>`;

if (operacion === '--help' || !operacion) {
  console.log(ayuda);
} else {
  const db = abrirBaseDeDatosApi();
  try {
    const registro = createCompanyRegistry(db);
    const certificados = createCertificatesService(db, { storage: createStudentStorage(db) });
    const [primero, segundo, tercero] = args;
    const asignacion = /^(alta|baja)-(administrador|empleado)$/.exec(operacion);
    if (asignacion && args.length === (operacion === 'alta-empleado' ? 3 : 2)) {
      const [, cambio, rol] = asignacion;
      await registro.changeAssignment(rol, cambio, primero, segundo, tercero);
      console.log('Asignación actualizada.');
    } else if (operacion === 'crear-empresa' && args.length === 2) {
      await registro.addCompany(primero, segundo);
      console.log('Empresa registrada.');
    } else if (operacion === 'acreditar-nombre' && args.length === 2) {
      await registro.updateHolderName(primero, segundo);
      console.log('Nombre de la cuenta actualizado.');
    } else if (operacion === 'listar' && args.length === 1) {
      console.table(await registro.listForIssuer(primero));
    } else if (operacion === 'revocar' && args.length === 1) {
      await certificados.revoke(primero);
      console.log('Certificado revocado.');
    } else if (operacion === 'sustituir' && args.length === 2) {
      const { id } = await certificados.replace(primero, segundo);
      console.log('Certificado de sustitución registrado con ID', id);
    } else {
      console.error(ayuda);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}
