import './catalog-loader.mjs';
import { abrirBaseDeDatosApi } from './base-de-datos.js';

const { prepararDemoCertificados } = await import('./demo-certificados.js');

const alumno = {
  usuario: process.env.DEMO_CERT_USER,
  contraseña: process.env.DEMO_CERT_PASSWORD,
  nombre: process.env.DEMO_CERT_NOMBRE?.trim() || 'Lucía Navarro Pérez',
};
const admin = {
  usuario: process.env.DEMO_ADMIN_USER,
  contraseña: process.env.DEMO_ADMIN_PASSWORD,
  nombre: process.env.DEMO_ADMIN_NOMBRE?.trim() || 'Carlos Méndez Vidal',
};

try {
  if (![alumno.usuario, alumno.contraseña, admin.usuario, admin.contraseña].every((valor) => valor?.trim())) {
    throw new Error('Indica DEMO_CERT_USER, DEMO_CERT_PASSWORD, DEMO_ADMIN_USER y DEMO_ADMIN_PASSWORD.');
  }
  const db = abrirBaseDeDatosApi();
  try {
    const resultado = await prepararDemoCertificados(db, { alumno, admin });
    console.log(
      `Empresa: ${resultado.empresa}. Alumno (14/15, pendiente ${resultado.ultimaLeccion}): ${resultado.alumno}. ` +
      `Admin de empresa: ${resultado.admin}.`,
    );
  } finally {
    db.close();
  }
} catch (error) {
  console.error(`No se completó la preparación de la demo de certificados. ${error.message}`);
  process.exitCode = 1;
}
