/**
 * Modelo de demostración del resumen semanal: extractivo, sin IA ni claves.
 *
 * Compone el texto solo con lo que recibe: periodo y, por tramo, título, minuto, recuento y el
 * resumen del catálogo, que pega literal. Así no puede inventar una causa que no esté en el
 * tramo. Cuando llegue la IA local, se inyecta otro modelo con la misma interfaz en
 * `createApiServer(db, { modeloResumen })`.
 *
 * @module api/modelo-resumen-demo
 */

/**
 * Modelo de demo del resumen semanal. Recibe exactamente lo que recibiría el modelo real.
 *
 * @typedef {{desde: string, hasta: string}} Periodo
 * @typedef {{lessonTitle: string, segmentTitle: string, minuto: string, cuenta: number,
 *   resumen: string}} Tramo
 * @param {{periodo: Periodo, tramos: Tramo[]}} entrada
 * @returns {{text: string}}
 */
export function crearModeloResumenDemo() {
  return function modeloResumen({ periodo, tramos }) {
    const lineas = tramos.map((tramo, indice) =>
      `${indice + 1}. «${tramo.segmentTitle}» (${tramo.lessonTitle} · ${tramo.minuto}) — ` +
      `${tramo.cuenta} fallos. ${tramo.resumen}`);

    return {
      text: `Resumen del periodo ${periodo.desde} al ${periodo.hasta}. Los tramos con más ` +
        `fallos son:\n\n${lineas.join('\n\n')}`,
    };
  };
}
