import { findSegment, findShort } from '../../catalogo.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/**
 * Fecha corta en español: «Hoy», «Ayer» o «15 nov». Sin Intl, para no depender del motor.
 * @param {string} iso
 * @param {Date} [ahora]
 */
export function fechaCorta(iso, ahora = new Date()) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(ahora) - dia(fecha)) / 86400000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return `${fecha.getDate()} ${MESES[fecha.getMonth()]}`;
}

/** «2.1», «2.1 y 2.3» o «2.1, 2.2 y 2.3». */
export function listaDeLecciones(lessonIds) {
  if (lessonIds.length <= 1) return lessonIds.join('');
  return `${lessonIds.slice(0, -1).join(', ')} y ${lessonIds[lessonIds.length - 1]}`;
}

/**
 * Tramo de un `segmentId`. Si el id es de un short, devuelve el tramo de ese short.
 * @param {string|undefined} id
 * @returns {{segment: any, lesson: any}|undefined}
 */
export function tramoDe(id) {
  if (!id) return undefined;
  const directo = findSegment(id);
  if (directo) return directo;
  const short = findShort(id);
  return short ? findSegment(short.short.segmentId) : undefined;
}
