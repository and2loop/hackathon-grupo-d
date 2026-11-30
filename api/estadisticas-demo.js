import { course, getTestSlots } from '../src/data/catalog.js';
import { enTransaccion } from './base-de-datos.js';
import { alumnosSimulados } from './estadisticas.js';

/**
 * Simula un fallo por alumno y una lección saltada para uno de cada tres.
 * Guarda solo los recuentos y conserva la misma muestra si se repite el comando.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {Date} [hoy]
 */
export function prepararEstadisticasDemo(db, hoy = new Date()) {
  const lecciones = course.modules.flatMap(({ lessons }) => lessons).filter(({ id }) => getTestSlots(id).length > 0);
  const tramos = lecciones.flatMap(({ id }) =>
    [...new Set(getTestSlots(id).map(([pregunta]) => pregunta.segmentId))]
      .map((segmentId) => ({ lessonId: id, segmentId })));
  const destacados = tramos.filter(({ lessonId }) => lessonId === '3.2').slice(0, 3);
  const dias = Array.from({ length: 7 }, (_, dia) => new Date(hoy.getTime() - dia * 86400000).toISOString().slice(0, 10));
  const sumar = db.prepare(`
    INSERT INTO recuentos_simulados (dia, lessonId, segmentId, tipo, cuenta) VALUES (?, ?, ?, ?, 1)
    ON CONFLICT (dia, lessonId, segmentId, tipo) DO UPDATE SET cuenta = cuenta + 1
  `);

  return enTransaccion(db, () => {
    if (db.prepare('SELECT 1 FROM recuentos_simulados LIMIT 1').get()) return false;
    let repartidos = 0;
    for (let alumno = 0; alumno < alumnosSimulados; alumno++) {
      const dia = dias[alumno % dias.length];
      const destacadosIndex = alumno % 8;
      const tramo = destacados[destacadosIndex] ?? tramos[repartidos++ % tramos.length];
      sumar.run(dia, tramo.lessonId, tramo.segmentId, 'fallo');
      if (alumno % 3 === 0) {
        sumar.run(dia, lecciones[(alumno / 3) % lecciones.length].id, '', 'leccion_saltada');
      }
    }
    return true;
  });
}
