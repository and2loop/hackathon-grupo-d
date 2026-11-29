import './catalog-loader.mjs';
import { abrirBaseDeDatosApi } from './base-de-datos.js';

const { prepararEstadisticasDemo } = await import('./estadisticas-demo.js');
const { alumnosSimulados } = await import('./estadisticas.js');

const db = abrirBaseDeDatosApi();
try {
  console.log(prepararEstadisticasDemo(db)
    ? `Recuentos cargados para ${alumnosSimulados.toLocaleString('es-ES', { useGrouping: 'always' })} alumnos simulados.`
    : 'Los recuentos simulados ya estaban cargados.');
} finally {
  db.close();
}
