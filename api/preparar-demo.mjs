import './catalog-loader.mjs';
import { abrirBaseDeDatosApi } from './base-de-datos.js';

const { prepararCuentasDemo } = await import('./demo.js');

const avance = {
  usuario: process.env.DEMO_AVANCE_USER,
  contraseña: process.env.DEMO_AVANCE_PASSWORD,
  nombre: 'Alumno de muestra',
};
const nueva = {
  usuario: process.env.DEMO_NUEVA_USER,
  contraseña: process.env.DEMO_NUEVA_PASSWORD,
  nombre: 'Alumno nuevo',
};

try {
  if (![avance.usuario, avance.contraseña, nueva.usuario, nueva.contraseña].every((valor) => valor?.trim())) {
    throw new Error('Indica DEMO_AVANCE_USER, DEMO_AVANCE_PASSWORD, DEMO_NUEVA_USER y DEMO_NUEVA_PASSWORD.');
  }
  const db = abrirBaseDeDatosApi();
  try {
    const resultado = await prepararCuentasDemo(db, { avance, nueva });
    console.log(`Cuenta a mitad de curso: ${resultado.avance}. Cuenta nueva: ${resultado.nueva}.`);
  } finally {
    db.close();
  }
} catch (error) {
  console.error(`No se completó la preparación de las cuentas de demo. ${error.message}`);
  process.exitCode = 1;
}
