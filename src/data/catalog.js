// Catálogo del curso: tipos (JSDoc) y helpers para leer src/data/manifest.json.
// FICHERO GENERADO por el pipeline del catálogo (`pipeline export`): no editar a mano.
// Guía para personas y agentes: src/data/README.md

import manifest from './manifest.json';

/**
 * @typedef {Object} Sentence  Frase de la transcripción.
 * @property {number} i       Índice de la frase dentro de la lección (0, 1, 2...).
 * @property {number} start   Inicio en segundos (con decimales).
 * @property {number} end     Fin en segundos (con decimales).
 * @property {string} text    Texto (subtítulos automáticos de YouTube, sin puntuación).
 */

/**
 * @typedef {Object} Segment  Tramo del vídeo: destino de una pregunta fallada ("ver el tramo que lo explica").
 * @property {string} id          Id estable: apartado + letra, p. ej. "1.2.1-a".
 * @property {number} start       Inicio en segundos enteros (modo virtual: redondeado hacia abajo).
 * @property {number} end         Fin en segundos enteros (modo virtual: redondeado hacia arriba).
 * @property {[number, number]} sentences  Primera y última frase de la transcripción (índices).
 * @property {string} title       Título; sale solo de lo que se dice en el vídeo.
 * @property {string} explanation Resumen; sale solo de lo que se dice en el vídeo.
 */

/**
 * @typedef {'rule'|'definition'|'pitfall'|'contrast'|'worked-example'|'why'|'analogy'|'takeaway'} ShortKind
 *   Tipo de momento: regla, definición, error típico, contraste A/B, ejemplo resuelto, porqué,
 *   analogía o conclusión.
 */

/**
 * @typedef {Object} Short  Momento importante de la lección: un subtramo de UN solo tramo.
 *   Modo virtual: se reproduce el vídeo de YouTube entre start y end.
 * @property {string} id          Id estable: id del tramo + "-s", p. ej. "1.2.2-e-s" (como mucho uno por tramo).
 * @property {string} segmentId   Tramo que lo contiene ("ver completo" y enlace con las preguntas).
 * @property {number} start       Inicio en segundos enteros (>= start del tramo).
 * @property {number} end         Fin en segundos enteros (<= end del tramo).
 * @property {[number, number]} sentences  Primera y última frase (dentro de las del tramo).
 * @property {string} title       Título; sale solo de lo que se dice en el clip.
 * @property {ShortKind} kind
 * @property {string} reason      Se muestra al alumno: una frase con lo que se lleva, solo de lo que se dice en el clip.
 */

/**
 * @typedef {Object} Section  Apartado del temario dentro de una lección.
 * @property {string} id            P. ej. "1.2.1".
 * @property {string} title
 * @property {Segment[]} segments   Uno o varios tramos, en orden.
 */

/**
 * @typedef {Object} Question  Pregunta del banco de la lección (lo genera el agente banco de preguntas).
 * @property {string} id          P. ej. "1.2-q1".
 * @property {string} prompt
 * @property {string[]} options   Siempre 4. La app puede barajarlas: la correcta es options[correct].
 * @property {number} correct     Índice de la opción correcta.
 * @property {string} segmentId   Tramo que explica la respuesta: adónde mandar al alumno si falla.
 * @property {string} explanation Se muestra al alumno después de responder.
 * @property {number|null} testSlot  1–8 si es una pregunta clave del test fijo de la lección; cada clave
 *   tiene 3 variantes (mismo tramo, otro enunciado) y en cada intento sale una. null: solo para Repaso.
 */

/**
 * @typedef {Object} Lesson  Lección = un vídeo de YouTube.
 * @property {string} id                 P. ej. "1.2".
 * @property {string} title
 * @property {{youtubeId: string, duration: number}} video   duration en segundos.
 * @property {string} transcript         Ruta relativa a src/data (p. ej. "transcripts/1.2.json").
 * @property {Section[]} sections
 * @property {Short[]} shorts            Selección de momentos importantes, en orden de vídeo (1–6 por lección).
 * @property {Question[]} questions
 */

/**
 * @typedef {Object} Module
 * @property {string} id
 * @property {number} number
 * @property {string} title
 * @property {Lesson[]} lessons
 */

/**
 * @typedef {Object} Course
 * @property {string} id
 * @property {string} title
 * @property {string} channel
 * @property {string|null} playlistId
 * @property {string|null} description
 * @property {boolean} isNew
 * @property {boolean} trending
 * @property {boolean} promoted
 * @property {Module[]} modules
 */

/**
 * @typedef {Object} Manifest
 * @property {number} schemaVersion
 * @property {'virtual'|'cut'} shortsMode   virtual: se reproduce el vídeo de YouTube entre start y end.
 * @property {Course} course
 */

/** @type {Manifest} */
export const catalog = manifest;
export const course = manifest.course;

// Índices para búsquedas rápidas (se construyen una vez al importar).
const lessonsById = new Map();
const segmentsById = new Map();
const shortsById = new Map();
const questionsById = new Map();
for (const module of course.modules) {
  for (const lesson of module.lessons) {
    lessonsById.set(lesson.id, { lesson, module });
    for (const section of lesson.sections) {
      for (const segment of section.segments) {
        segmentsById.set(segment.id, { segment, section, lesson, module });
      }
    }
    for (const short of lesson.shorts) {
      shortsById.set(short.id, { short, lesson, module });
    }
    for (const question of lesson.questions) {
      questionsById.set(question.id, { question, lesson, module });
    }
  }
}

// Carga perezosa de transcripciones (Metro necesita require con rutas fijas).
const transcriptLoaders = {
  '1.1': () => require('./transcripts/1.1.json'),
  '1.2': () => require('./transcripts/1.2.json'),
  '2.1': () => require('./transcripts/2.1.json'),
  '2.2': () => require('./transcripts/2.2.json'),
  '2.3': () => require('./transcripts/2.3.json'),
  '2.4': () => require('./transcripts/2.4.json'),
  '3.1': () => require('./transcripts/3.1.json'),
  '3.2': () => require('./transcripts/3.2.json'),
  '3.3': () => require('./transcripts/3.3.json'),
  '3.4': () => require('./transcripts/3.4.json'),
  '3.5': () => require('./transcripts/3.5.json'),
  '3.6': () => require('./transcripts/3.6.json'),
  '4.1': () => require('./transcripts/4.1.json'),
  '4.2': () => require('./transcripts/4.2.json'),
  '4.3': () => require('./transcripts/4.3.json'),
};

/**
 * Lección por id.
 * @param {string} lessonId  P. ej. "1.2".
 * @returns {Lesson|undefined}
 */
export function findLesson(lessonId) {
  return lessonsById.get(lessonId)?.lesson;
}

/**
 * Módulo al que pertenece una lección.
 * @param {string} lessonId
 * @returns {Module|undefined}
 */
export function findModuleOfLesson(lessonId) {
  return lessonsById.get(lessonId)?.module;
}

/**
 * Tramo por id, con su apartado, lección y módulo.
 * @param {string} segmentId  P. ej. "1.2.1-a".
 * @returns {{segment: Segment, section: Section, lesson: Lesson, module: Module}|undefined}
 */
export function findSegment(segmentId) {
  return segmentsById.get(segmentId);
}

/**
 * Todos los tramos de una lección, en orden de temario.
 * @param {string} lessonId
 * @returns {Segment[]}
 */
export function getSegments(lessonId) {
  const lesson = findLesson(lessonId);
  return lesson ? lesson.sections.flatMap((section) => section.segments) : [];
}

/**
 * Shorts de una lección, en orden de vídeo.
 * @param {string} lessonId
 * @returns {Short[]}
 */
export function getShorts(lessonId) {
  return findLesson(lessonId)?.shorts ?? [];
}

/**
 * Short por id, con su lección y módulo.
 * @param {string} shortId  P. ej. "1.2.2-e-s".
 * @returns {{short: Short, lesson: Lesson, module: Module}|undefined}
 */
export function findShort(shortId) {
  return shortsById.get(shortId);
}

/**
 * Todos los shorts del curso, en orden de curso y de vídeo, con el id de su lección (para un feed).
 * @returns {Array<Short & {lessonId: string}>}
 */
export function getAllShorts() {
  return course.modules.flatMap((module) =>
    module.lessons.flatMap((lesson) => lesson.shorts.map((short) => ({ ...short, lessonId: lesson.id }))),
  );
}

/**
 * Tramo completo que contiene un short: para "ver completo" y para enseñar su explanation.
 * @param {Short} short
 * @returns {Segment|undefined}
 */
export function getShortSegment(short) {
  return findSegment(short.segmentId)?.segment;
}

/**
 * Tramo al que hay que mandar al alumno si falla una pregunta.
 * @param {Question} question
 * @returns {Segment|undefined}
 */
export function getQuestionTarget(question) {
  return findSegment(question.segmentId)?.segment;
}

/**
 * Banco completo de una lección: preguntas clave (con testSlot) y de Repaso.
 * @param {string} lessonId
 * @returns {Question[]}
 */
export function getQuestions(lessonId) {
  return findLesson(lessonId)?.questions ?? [];
}

/**
 * Pregunta por id, con su lección y módulo (para el historial, Repaso o la API).
 * @param {string} questionId  P. ej. "1.2-q1".
 * @returns {{question: Question, lesson: Lesson, module: Module}|undefined}
 */
export function findQuestion(questionId) {
  return questionsById.get(questionId);
}

/**
 * Test fijo de la lección: las variantes de cada pregunta clave, agrupadas y en orden de clave (1–8).
 * En cada intento se elige una variante de cada grupo. Lista vacía si la lección no tiene test.
 * @param {string} lessonId
 * @returns {Question[][]}
 */
export function getTestSlots(lessonId) {
  const slots = new Map();
  for (const question of getQuestions(lessonId)) {
    if (question.testSlot == null) continue;
    if (!slots.has(question.testSlot)) slots.set(question.testSlot, []);
    slots.get(question.testSlot).push(question);
  }
  return [...slots.keys()].sort((a, b) => a - b).map((slot) => slots.get(slot));
}

/**
 * Lección siguiente en el orden del curso (o undefined si es la última).
 * @param {string} lessonId
 * @returns {Lesson|undefined}
 */
export function getNextLesson(lessonId) {
  const all = course.modules.flatMap((module) => module.lessons);
  const index = all.findIndex((lesson) => lesson.id === lessonId);
  return index >= 0 ? all[index + 1] : undefined;
}

/**
 * Transcripción de una lección (se carga al pedirla).
 * @param {string} lessonId
 * @returns {{lessonId: string, youtubeId: string, source: string, lang: string, sentences: Sentence[]}|undefined}
 */
export function loadTranscript(lessonId) {
  const load = transcriptLoaders[lessonId];
  return load ? load() : undefined;
}

/**
 * Segundos a "MM:SS" (o "H:MM:SS" si pasa de una hora).
 * @param {number} seconds
 * @returns {string}
 */
export function secondsToMMSS(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${String(m).padStart(2, '0')}:${s}`;
}

/**
 * URL de YouTube que empieza en un segundo concreto (útil fuera de la app o como respaldo).
 * @param {string} youtubeId
 * @param {number} [start]
 * @returns {string}
 */
export function youtubeUrl(youtubeId, start = 0) {
  return `https://www.youtube.com/watch?v=${youtubeId}${start ? `&t=${Math.floor(start)}s` : ''}`;
}
