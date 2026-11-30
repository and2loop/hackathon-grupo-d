import { findLesson, findSegment, secondsToMMSS, youtubeUrl } from '../src/data/catalog.js';
import { maxEventosPorLote, patronIdDeLote, validarEvento } from '../src/analitica/eventos.js';
import { enTransaccion } from './base-de-datos.js';
import { ApiError } from './errores.js';

export const alumnosSimulados = 1200;

/** @param {import('node:sqlite').DatabaseSync} db */
export function prepararSumaDeRecuentos(db) {
  return db.prepare(`
    INSERT INTO recuentos (dia, lessonId, segmentId, tipo, cuenta) VALUES (?, ?, ?, ?, 1)
    ON CONFLICT (dia, lessonId, segmentId, tipo) DO UPDATE SET cuenta = cuenta + 1
  `);
}

/** @param {string|null} desde */
function validarFecha(desde) {
  if (desde === null) return '';
  const fecha = new Date(`${desde}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || Number.isNaN(fecha.getTime()) ||
      fecha.toISOString().slice(0, 10) !== desde) throw new ApiError('INVALID_DATE');
  return desde;
}

/** @param {import('node:sqlite').DatabaseSync} db */
export function createStatisticsService(db) {
  const sumar = prepararSumaDeRecuentos(db);
  const buscarLote = db.prepare('SELECT guardados FROM lotes_eventos WHERE id = ?');
  const guardarLote = db.prepare('INSERT INTO lotes_eventos (id, guardados) VALUES (?, ?)');
  const ranking = db.prepare(`
    WITH seleccion AS (
      SELECT lessonId, segmentId, tipo, cuenta, 0 AS simulado FROM recuentos WHERE dia >= :desde
      UNION ALL
      SELECT lessonId, segmentId, tipo, cuenta, 1 AS simulado FROM recuentos_simulados WHERE dia >= :desde
    )
    SELECT lessonId, segmentId, tipo, SUM(cuenta) AS cuenta, MAX(simulado) AS simulado
    FROM seleccion
    WHERE tipo IN ('fallo', 'leccion_saltada')
    GROUP BY tipo, lessonId, segmentId
    HAVING SUM(cuenta) >= 5
    ORDER BY cuenta DESC, lessonId, segmentId
  `);

  return {
    /** @param {unknown} datos @param {string|string[]} [idDeLote] */
    guardarEventos(datos, idDeLote) {
      if (!Array.isArray(datos) || datos.length === 0 || datos.length > maxEventosPorLote ||
          (idDeLote !== undefined && (typeof idDeLote !== 'string' || !patronIdDeLote.test(idDeLote)))) {
        throw new ApiError('INVALID_EVENTS');
      }
      const eventos = datos.map(validarEvento);
      if (eventos.some((evento) => evento === null)) throw new ApiError('INVALID_EVENTS');
      const dia = new Date().toISOString().slice(0, 10);
      return enTransaccion(db, () => {
        const id = idDeLote?.toLowerCase();
        const previo = id === undefined ? undefined : buscarLote.get(id);
        if (previo) return { guardados: Number(previo.guardados) };
        for (const { tipo, lessonId, segmentId } of eventos) sumar.run(dia, lessonId, segmentId ?? '', tipo);
        if (id !== undefined) guardarLote.run(id, eventos.length);
        return { guardados: eventos.length };
      });
    },

    /** @param {string|null} [desde] */
    consultar(desde = null) {
      const tramosMasFallados = [];
      const leccionesMasSaltadas = [];
      let incluyeSimulacion = false;
      for (const fila of ranking.all({ desde: validarFecha(desde) })) {
        const { lessonId, segmentId, tipo, cuenta, simulado } = fila;
        const leccion = findLesson(String(lessonId));
        if (!leccion) continue;
        const base = { lessonId: leccion.id, lessonTitle: leccion.title, cuenta: Number(cuenta), simulado: Boolean(simulado) };
        if (tipo === 'fallo') {
          const tramo = findSegment(String(segmentId));
          if (tramo?.lesson.id !== leccion.id) continue;
          tramosMasFallados.push({
            ...base, segmentId: tramo.segment.id, segmentTitle: tramo.segment.title,
            startSeconds: tramo.segment.start, minuto: secondsToMMSS(tramo.segment.start),
            videoUrl: youtubeUrl(leccion.video.youtubeId, tramo.segment.start),
          });
        } else {
          leccionesMasSaltadas.push(base);
        }
        incluyeSimulacion ||= base.simulado;
      }
      return {
        alumnosSimulados: incluyeSimulacion ? alumnosSimulados : null,
        tramosMasFallados,
        leccionesMasSaltadas,
      };
    },
  };
}
