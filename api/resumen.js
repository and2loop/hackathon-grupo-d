/**
 * Resumen semanal para los tutores: `GET /resumen`.
 *
 * Toma los tres tramos más fallados del periodo desde `createStatisticsService(db)`, añade el
 * título de la lección, el minuto y el resumen del tramo desde el catálogo y se lo pasa al
 * modelo. Al modelo **solo** llegan recuentos y datos del catálogo: ni `studentId`, ni nombre,
 * ni usuario, ni identificadores de alumno (SPEC §7 y §4 historia 8).
 *
 * El texto se guarda en memoria por periodo y por recuento, para que el panel pueda repetir la
 * consulta sin repetir llamadas al modelo.
 *
 * @module api/resumen
 */

import { findSegment } from '../src/data/catalog.js';
import { ApiError } from './errores.js';

/** Tramos que explica el resumen (SPEC §4 historia 8). */
export const TRAMOS_RESUMEN = 3;
/** Días del periodo cuando no se envía fecha inicial. */
export const DIAS_RESUMEN = 7;
/** Máximo de caracteres del texto que se guarda del modelo. */
const LIMITE_TEXTO = 4000;
/** Resúmenes distintos que se conservan en memoria. */
const LIMITE_CACHE = 50;

/** @param {unknown} dato @returns {dato is Record<string, unknown>} */
function esObjeto(dato) {
  return dato !== null && typeof dato === 'object' && !Array.isArray(dato);
}

/**
 * Fecha UTC `AAAA-MM-DD` con los días indicados restados.
 * @param {string} fecha @param {number} dias
 * @returns {string}
 */
function restarDias(fecha, dias) {
  const momento = new Date(`${fecha}T00:00:00.000Z`);
  momento.setUTCDate(momento.getUTCDate() - dias);
  return momento.toISOString().slice(0, 10);
}

/**
 * @typedef {{desde: string, hasta: string}} Periodo
 * @typedef {{segmentId: string, lessonTitle: string, segmentTitle: string, minuto: string,
 *   cuenta: number, resumen: string}} TramoResumen
 * @typedef {{lessonTitle: string, segmentTitle: string, minuto: string, cuenta: number,
 *   resumen: string}} TramoModelo
 * @typedef {(entrada: {periodo: Periodo, tramos: TramoModelo[]}) =>
 *   Promise<{text: string}>|{text: string}} ModeloResumen
 */

/**
 * @param {{statistics: {consultar: (desde?: string|null) => {tramosMasFallados: Array<Record<string, unknown>>}},
 *   modelo: ModeloResumen|null|undefined}} dependencias `statistics` es el servicio de
 *   `api/estadisticas.js`. `modelo` `null` deja la ruta sin modelo (`503 MODEL_NOT_DEFINED`).
 */
export function createSummaryService({ statistics, modelo }) {
  /** @type {Map<string, {periodo: Periodo, tramos: TramoResumen[], texto: string}>} */
  const cache = new Map();

  return {
    /**
     * Genera el resumen del periodo. Devuelve el mismo texto mientras los recuentos no cambien.
     * @param {string|null} [desde] Fecha inicial `AAAA-MM-DD` en UTC. Sin ella, los últimos 7 días.
     * @returns {Promise<{periodo: Periodo, tramos: TramoResumen[], texto: string|null}>} `texto`
     *   es `null` cuando no hay tramos con al menos 5 fallos: no hace falta modelo.
     * @throws {ApiError} `INVALID_DATE`, `MODEL_NOT_DEFINED` o `MODEL_ERROR`.
     */
    async generar(desde = null) {
      const hasta = new Date().toISOString().slice(0, 10);
      const inicio = desde ?? restarDias(hasta, DIAS_RESUMEN - 1);
      // consultar valida la fecha y aplica el umbral de 5 fallos.
      const { tramosMasFallados } = statistics.consultar(inicio);

      /** @type {TramoResumen[]} */
      const tramos = [];
      for (const fila of tramosMasFallados.slice(0, TRAMOS_RESUMEN)) {
        const encontrado = findSegment(String(fila.segmentId));
        if (!encontrado) continue;
        tramos.push({
          segmentId: encontrado.segment.id,
          lessonTitle: String(fila.lessonTitle),
          segmentTitle: String(fila.segmentTitle),
          minuto: String(fila.minuto),
          cuenta: Number(fila.cuenta),
          resumen: encontrado.segment.explanation,
        });
      }

      const periodo = { desde: inicio, hasta };
      if (tramos.length === 0) return { periodo, tramos, texto: null };

      const clave = JSON.stringify([periodo, tramos]);
      const guardado = cache.get(clave);
      if (guardado) return guardado;

      if (!modelo) throw new ApiError('MODEL_NOT_DEFINED');

      // Lo que recibe el modelo: periodo y, por tramo, recuento, título y resumen del catálogo.
      const paraElModelo = {
        periodo,
        tramos: tramos.map(({ lessonTitle, segmentTitle, minuto, cuenta, resumen }) =>
          ({ lessonTitle, segmentTitle, minuto, cuenta, resumen })),
      };

      /** @type {{text?: unknown}} */
      let respuesta;
      try {
        respuesta = await modelo(paraElModelo);
      } catch {
        throw new ApiError('MODEL_ERROR');
      }
      if (!esObjeto(respuesta) || typeof respuesta.text !== 'string' || respuesta.text.trim().length === 0) {
        throw new ApiError('MODEL_ERROR');
      }

      const resultado = { periodo, tramos, texto: respuesta.text.slice(0, LIMITE_TEXTO) };
      if (cache.size >= LIMITE_CACHE) cache.delete(cache.keys().next().value);
      cache.set(clave, resultado);
      return resultado;
    },
  };
}
