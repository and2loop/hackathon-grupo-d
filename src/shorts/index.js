import { course, findLesson, findModuleOfLesson, findShort, getAllShorts, getShorts } from '../data/catalog.js';

/** @typedef {{courseId: string, lessonId?: string}} FeedSelection */
/** @typedef {{courseId: string, lessonId: string}} LessonIds */
/** @typedef {import('../cursos/index.js').createCoursesService} CreateCoursesService */
/** @typedef {ReturnType<CreateCoursesService>} CoursesService */
/** @typedef {import('../leccion/index.js').createLessonService} CreateLessonService */
/** @typedef {ReturnType<CreateLessonService>} LessonService */

/**
 * @typedef {Object} FeedItem
 * @property {string} shortId
 * @property {string} lessonId
 * @property {string} lessonTitle
 * @property {string|null} moduleId
 * @property {string|null} moduleTitle
 * @property {string|null} youtubeId
 * @property {number} start Segundo de inicio del clip en el vídeo.
 * @property {number} end Segundo de fin del clip.
 * @property {number} durationSeconds
 * @property {string} title
 * @property {string} kind Tipo de momento (definición, ejemplo resuelto…).
 * @property {string} reason Frase para el alumno con lo que se lleva del clip.
 * @property {number} index Posición en el feed, desde cero.
 * @property {number} clipIndex Clip dentro de su lección, desde uno.
 * @property {number} clipCount Clips que tiene esa lección.
 */

/**
 * @typedef {Object} Feed
 * @property {'lesson'|'course'} scope
 * @property {{id: string, title: string}} course
 * @property {{id: string, title: string}|null} lesson Lección cuando el feed es de una sola lección.
 * @property {FeedItem[]} items
 * @property {string|null} shortId Short en el que se quedó el alumno; el primero si aún no hay guardado.
 * @property {number} index Su posición; `-1` si el feed está vacío.
 * @property {number} total
 */

const errorMessages = {
  SHORT_NOT_FOUND: 'El short no está disponible en esta lección.',
  INVALID_STEP: 'El paso del feed solo admite avanzar (1) o retroceder (-1).',
};

export class ShortsError extends Error {
  /** @param {keyof typeof errorMessages} code */
  constructor(code) {
    super(errorMessages[code]);
    this.name = 'ShortsError';
    this.code = code;
  }
}

/**
 * Tarjeta de un short ya resuelta contra el catálogo.
 * @param {import('../data/catalog.js').Short} short
 * @param {string} lessonId
 * @param {{index: number, clipIndex: number, clipCount: number}} position
 * @returns {FeedItem}
 */
function feedItem(short, lessonId, { index, clipIndex, clipCount }) {
  const lesson = findLesson(lessonId);
  const module = findModuleOfLesson(lessonId);
  return {
    shortId: short.id,
    lessonId,
    lessonTitle: lesson?.title ?? '',
    moduleId: module?.id ?? null,
    moduleTitle: module?.title ?? null,
    youtubeId: lesson?.video.youtubeId ?? null,
    start: short.start,
    end: short.end,
    durationSeconds: short.end - short.start,
    title: short.title,
    kind: short.kind,
    reason: short.reason,
    index,
    clipIndex,
    clipCount,
  };
}

/** @param {Array<import('../data/catalog.js').Short & {lessonId?: string}>} shorts @returns {FeedItem[]} */
function feedItems(shorts) {
  /** @type {Map<string, number>} */
  const clips = new Map();
  for (const short of shorts) clips.set(short.lessonId, (clips.get(short.lessonId) ?? 0) + 1);

  /** @type {Map<string, number>} */
  const seen = new Map();
  return shorts.map((short, index) => {
    const clipIndex = (seen.get(short.lessonId) ?? 0) + 1;
    seen.set(short.lessonId, clipIndex);
    return feedItem(short, short.lessonId, { index, clipIndex, clipCount: clips.get(short.lessonId) ?? 0 });
  });
}

/**
 * @param {'lesson'|'course'} scope
 * @param {{id: string, lessonId?: string, shortId?: string}} source
 * @param {FeedItem[]} items
 * @param {string} [savedId]
 * @returns {Feed}
 */
function buildFeed(scope, source, items, savedId) {
  const wanted = savedId ?? items[0]?.shortId;
  const found = wanted ? items.findIndex((item) => item.shortId === wanted) : -1;
  const index = found >= 0 ? found : items.length > 0 ? 0 : -1;
  const lesson = source.lessonId ? findLesson(source.lessonId) : undefined;
  return {
    scope,
    course: { id: course.id, title: course.title },
    lesson: lesson ? { id: lesson.id, title: lesson.title } : null,
    items,
    shortId: index >= 0 ? items[index].shortId : null,
    index,
    total: items.length,
  };
}

/**
 * Siguiente (`step: 1`) o anterior (`step: -1`) short de un feed ya cargado; `null` en los extremos.
 * Helper puro, sin red ni almacén, para el deslizamiento; no es una operación del servicio.
 * @param {Feed} feed
 * @param {string} shortId
 * @param {1|-1} step
 * @returns {FeedItem|null}
 */
export function adjacentShort(feed, shortId, step) {
  if (step !== 1 && step !== -1) throw new ShortsError('INVALID_STEP');
  const index = feed.items.findIndex((item) => item.shortId === shortId);
  if (index < 0) throw new ShortsError('SHORT_NOT_FOUND');
  const next = index + step;
  return next < 0 || next >= feed.items.length ? null : feed.items[next];
}

/**
 * Feed de shorts de una lección o de todo el curso, pensado para pasarse deslizando.
 * @param {{courses: Pick<CoursesService, 'getLessonTarget'|'getResumeTarget'|'saveLessonPosition'>,
 *   lesson: Pick<LessonService, 'videoFromShort'>}} dependencies
 */
export function createShortsService({ courses, lesson }) {
  /**
   * @param {string} studentId
   * @param {FeedSelection} selection
   * @returns {Promise<{items: FeedItem[], savedId: string|undefined, lessonId: string|undefined}>}
   */
  async function prepare(studentId, { courseId, lessonId }) {
    if (lessonId === undefined || lessonId === null) {
      const target = await courses.getResumeTarget(studentId, courseId, 'shorts');
      const items = feedItems(getAllShorts());
      const savedId = target?.mode === 'shorts' ? target.segmentId : undefined;
      return { items, savedId, lessonId: undefined };
    }

    // Lee primero: valida la lección, la inscripción y el alumno.
    const { target } = await courses.getLessonTarget(studentId, courseId, lessonId, 'shorts');
    return {
      items: feedItems(getShorts(lessonId).map((short) => ({ ...short, lessonId }))),
      savedId: target.mode === 'shorts' ? target.segmentId : undefined,
      lessonId,
    };
  }

  /**
   * Short encontrado y comprobado contra la lección pedida.
   * @param {string} shortId
   * @param {string} [lessonId]
   */
  function requireShort(shortId, lessonId) {
    const match = findShort(shortId);
    if (!match || (lessonId !== undefined && lessonId !== null && match.lesson.id !== lessonId)) {
      throw new ShortsError('SHORT_NOT_FOUND');
    }
    return match;
  }

  return {
    /**
     * Carga el feed y el short en el que va el alumno.
     * @param {string} studentId
     * @param {FeedSelection} selection Con `lessonId` para la lección; sin él, para todo el curso.
     * @returns {Promise<Feed>}
     */
    async loadFeed(studentId, selection) {
      const { items, savedId, lessonId } = await prepare(studentId, selection ?? {});
      return buildFeed(lessonId === undefined ? 'course' : 'lesson', { ...selection, lessonId }, items, savedId);
    },

    /**
     * Guarda en qué short iba el alumno. La interfaz lo llama al terminar cada deslizamiento.
     * @param {string} studentId
     * @param {{courseId: string, lessonId?: string, shortId: string}} position
     * @returns {Promise<FeedItem>} La tarjeta guardada.
     */
    async moveTo(studentId, { courseId, lessonId, shortId } = {}) {
      const match = requireShort(shortId, lessonId);
      await courses.saveLessonPosition(studentId, courseId, match.lesson.id, {
        mode: 'shorts', segmentId: match.short.id,
      });
      // El índice tiene que ser el del feed que tiene abierto la pantalla: el de la lección o el del curso.
      const courseFeed = lessonId === undefined || lessonId === null;
      const items = courseFeed
        ? feedItems(getAllShorts())
        : feedItems(getShorts(match.lesson.id).map((short) => ({ ...short, lessonId: match.lesson.id })));
      return items.find((item) => item.shortId === match.short.id) ?? feedItem(match.short, match.lesson.id, {
        index: 0, clipIndex: 1, clipCount: items.length,
      });
    },

    /**
     * «Ver en el vídeo»: destino del reproductor en el trozo completo del short.
     * @param {string} studentId
     * @param {LessonIds} ids
     * @param {string} shortId
     * @param {{fullSegment?: boolean}} [options] `false` abre en el segundo exacto del clip.
     * @returns {Promise<{courseId: string, lessonId: string, mode: 'video', positionSeconds: number}>}
     */
    async videoFromShort(studentId, ids, shortId, { fullSegment = true } = {}) {
      requireShort(shortId, ids.lessonId);
      return lesson.videoFromShort(studentId, ids, shortId, { fullSegment });
    },

    /**
     * «Preguntar al tutor»: destino de la pantalla del tutor con el contexto del short.
     * El `studentId` se recibe por convención de las operaciones del servicio; la pantalla
     * resuelve la sesión y este método solo mira el catálogo.
     * @param {string} studentId
     * @param {{courseId: string, lessonId?: string}} ids
     * @param {string} shortId
     * @returns {Promise<{screen: 'tutor', courseId: string, lessonId: string, shortId: string, segmentId: string}>}
     */
    async askTutor(studentId, { courseId, lessonId } = {}, shortId) {
      const match = requireShort(shortId, lessonId);
      return {
        screen: 'tutor',
        courseId,
        lessonId: match.lesson.id,
        shortId: match.short.id,
        segmentId: match.short.segmentId,
      };
    },
  };
}
