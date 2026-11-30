import { findLesson, findQuestion, findSegment, getTestSlots } from '../data/catalog.js';

export const maxEventosPorLote = 50;
export const patronIdDeLote = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** @typedef {'repaso'|'leccion_saltada'|'tramo_visto'|'tramo_saltado'|'short_visto'} TipoDeEvento */
/** @typedef {{tipo: TipoDeEvento, lessonId: string, segmentId?: string, questionId?: string}} Evento */
const campos = new Set(['tipo', 'lessonId', 'segmentId', 'questionId']);

/** @param {unknown} entrada @returns {Evento|null} */
export function validarEvento(entrada) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada) ||
      Object.keys(entrada).some((campo) => !campos.has(campo))) return null;

  const { tipo, lessonId, segmentId, questionId } = /** @type {Evento} */ (entrada);
  const lesson = findLesson(lessonId);
  if (!lesson) return null;
  if (tipo === 'leccion_saltada') {
    return segmentId === undefined && questionId === undefined && getTestSlots(lessonId).length > 0
      ? { tipo, lessonId } : null;
  }

  if (questionId !== undefined && tipo !== 'repaso') return null;
  const pregunta = questionId === undefined ? undefined : findQuestion(questionId);
  if (questionId !== undefined &&
      (pregunta?.lesson.id !== lessonId || (segmentId !== undefined && segmentId !== pregunta.question.segmentId))) {
    return null;
  }

  const destino = segmentId === undefined ? pregunta?.question.segmentId : segmentId;
  if (!destino || findSegment(destino)?.lesson.id !== lessonId) return null;
  if (tipo === 'short_visto' && !lesson.shorts.some((short) => short.segmentId === destino)) return null;
  if (tipo !== 'repaso' && tipo !== 'tramo_visto' && tipo !== 'tramo_saltado' && tipo !== 'short_visto') return null;
  return { tipo, lessonId, segmentId: destino };
}
