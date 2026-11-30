import { CoursesError } from '../cursos/index.js';
import { course, findLesson, findModuleOfLesson, findSegment, findShort, getShortSegment, getShorts, getTestSlots } from '../data/catalog.js';

export { CoursesError };
export { secondsToMMSS } from '../data/catalog.js';

/** @typedef {ReturnType<typeof import('../cursos/index.js').createCoursesService>} CoursesService */
/** @typedef {Pick<ReturnType<typeof import('../analitica/index.js').createAnalyticsService>, 'track'>} Analytics */
/** @typedef {import('../cursos/index.js').Checkpoint} Checkpoint */
/** @typedef {import('../cursos/index.js').PlaybackMode} PlaybackMode */
/** @typedef {import('../cursos/index.js').ResumeTarget} PlaybackTarget */
/** @typedef {Extract<PlaybackTarget, {mode: 'video'}>} VideoTarget */
/** @typedef {{courseId: string, lessonId: string}} LessonIds */
/** @typedef {LessonIds & ({mode?: 'video', positionSeconds?: number, segmentId?: never}|{mode: 'shorts', segmentId?: string, positionSeconds?: never})} LessonSelection */
/** @typedef {'before_video'|'after_video'} TestEntry */
/** @typedef {LessonIds & {screen: 'test', entry: TestEntry}} TestTarget */
/** @typedef {'video_finished'|'test_passed'} LessonConfirmation */

const errorMessages = {
  REVIEW_SEGMENT_NOT_FOUND: 'El tramo de repaso no está disponible en esta lección.',
  INVALID_TEST_ENTRY: 'No se ha podido abrir el test desde esta pantalla.',
  INVALID_CONFIRMATION: 'Termina el vídeo o aprueba el test de la lección para continuar.',
};

export class LessonError extends Error {
  /** @param {keyof typeof errorMessages} code */
  constructor(code) {
    super(errorMessages[code]);
    this.name = 'LessonError';
    this.code = code;
  }
}

/** @param {number} count */
function availability(count) {
  return { available: count > 0, count };
}

/** @param {LessonIds} ids @param {number} count @param {TestEntry} entry */
function testAction({ courseId, lessonId }, count, entry) {
  /** @type {TestTarget|null} */
  const target = count > 0 ? { courseId, lessonId, screen: 'test', entry } : null;
  return { ...availability(count), target };
}

/** @param {LessonSelection} selection @returns {PlaybackMode|Checkpoint} */
function requestedPlayback({ mode = 'video', positionSeconds, segmentId }) {
  if ((positionSeconds !== undefined && mode !== 'video') || (segmentId !== undefined && mode !== 'shorts')) {
    throw new CoursesError('INVALID_MODE');
  }
  if (mode === 'video' && positionSeconds !== undefined) return { mode, positionSeconds };
  if (mode === 'shorts' && segmentId !== undefined) return { mode, segmentId };
  return mode;
}

/**
 * Resuelve las acciones de Lección con el catálogo y el progreso compartidos.
 * @param {Pick<CoursesService, 'getLessonTarget'|'saveLessonPosition'|'completeLesson'>} courses
 * @param {{analytics?: Analytics}} [options]
 */
export function createLessonService(courses, { analytics } = {}) {
  /** @param {string} studentId @param {LessonIds} ids @param {PlaybackMode|Checkpoint} [playback] */
  async function readLesson(studentId, { courseId, lessonId }, playback = 'video') {
    const state = await courses.getLessonTarget(studentId, courseId, lessonId, playback);
    const lesson = findLesson(lessonId);
    if (!lesson) throw new CoursesError('LESSON_NOT_FOUND');
    return { lesson, ...state };
  }

  return {
    /** @param {string} studentId @param {LessonSelection} selection */
    async loadLesson(studentId, selection) {
      const { lesson, target, status } = await readLesson(studentId, selection, requestedPlayback(selection));
      const module = findModuleOfLesson(lesson.id);
      if (!module) throw new CoursesError('LESSON_NOT_FOUND');
      const shorts = getShorts(lesson.id);
      return {
        course: { id: course.id, title: course.title },
        module: { id: module.id, title: module.title },
        lesson: { id: lesson.id, title: lesson.title, status },
        video: { youtubeId: lesson.video.youtubeId, durationSeconds: lesson.video.duration },
        positionSeconds: target.mode === 'video' ? target.positionSeconds
          : shorts.find((short) => short.id === target.segmentId)?.start ?? 0,
        target,
        sections: lesson.sections.map((section) => ({
          id: section.id,
          title: section.title,
          positionSeconds: section.segments[0].start,
        })),
        shorts: availability(shorts.length),
        test: availability(getTestSlots(lesson.id).length),
      };
    },

    /** @param {string} studentId @param {PlaybackTarget} target Punto real que comunica el reproductor. */
    async savePosition(studentId, { courseId, lessonId, ...checkpoint }) {
      return courses.saveLessonPosition(studentId, courseId, lessonId, checkpoint);
    },

    /**
     * @param {string} studentId
     * @param {LessonIds} ids
     * @param {string} shortId
     * @param {{fullSegment?: boolean}} [options]
     * @returns {Promise<VideoTarget>}
     */
    async videoFromShort(studentId, ids, shortId, { fullSegment = false } = {}) {
      const { lesson } = await readLesson(studentId, ids);
      const match = findShort(shortId);
      if (match?.lesson.id !== lesson.id) throw new CoursesError('INVALID_SEGMENT');
      const source = fullSegment ? getShortSegment(match.short) : match.short;
      if (!source) throw new LessonError('REVIEW_SEGMENT_NOT_FOUND');
      return { courseId: ids.courseId, lessonId: ids.lessonId, mode: 'video', positionSeconds: source.start };
    },

    /** @param {string} studentId @param {LessonIds} ids @param {TestEntry} entry */
    async openTest(studentId, ids, entry) {
      if (entry !== 'before_video' && entry !== 'after_video') throw new LessonError('INVALID_TEST_ENTRY');
      const { lesson } = await readLesson(studentId, ids);
      return testAction(ids, getTestSlots(lesson.id).length, entry);
    },

    /**
     * @param {string} studentId
     * @param {LessonIds} ids
     * @param {string} segmentId Referencia de la pregunta al tramo que explica la respuesta.
     * @returns {Promise<VideoTarget & {segmentTitle: string}>}
     */
    async reviewQuestion(studentId, ids, segmentId) {
      const { lesson } = await readLesson(studentId, ids);
      const match = findSegment(segmentId);
      if (match?.lesson.id !== lesson.id) throw new LessonError('REVIEW_SEGMENT_NOT_FOUND');
      await analytics?.track({ tipo: 'repaso', lessonId: lesson.id, segmentId }).catch(() => {});
      return {
        courseId: ids.courseId,
        lessonId: ids.lessonId,
        mode: 'video',
        positionSeconds: match.segment.start,
        segmentTitle: match.segment.title,
      };
    },

    /** @param {string} studentId @param {LessonIds} ids */
    async finishVideo(studentId, ids) {
      const { courseId, lessonId } = ids;
      const { lesson } = await readLesson(studentId, ids);
      const progress = await courses.saveLessonPosition(studentId, courseId, lessonId, {
        mode: 'video', positionSeconds: lesson.video.duration,
      });
      const test = testAction(ids, getTestSlots(lesson.id).length, 'after_video');
      return { progress, test, canConfirm: !test.available };
    },

    /** @param {string} studentId @param {LessonIds & {entry?: TestEntry}} ids @param {LessonConfirmation} confirmation */
    async confirmAndContinue(studentId, ids, confirmation) {
      const { courseId, lessonId } = ids;
      const { lesson, target, status } = await readLesson(studentId, ids);
      const hasTest = getTestSlots(lesson.id).length > 0;
      const videoFinished = target.mode === 'video' && target.positionSeconds === lesson.video.duration;
      const confirmed = hasTest ? confirmation === 'test_passed'
        : confirmation === 'video_finished' && (videoFinished || status === 'completed');
      if (!confirmed) throw new LessonError('INVALID_CONFIRMATION');

      const registrarSalto = analytics && confirmation === 'test_passed' && ids.entry === 'before_video' && !videoFinished
        ? () => analytics.track({ tipo: 'leccion_saltada', lessonId }).catch(() => {})
        : undefined;
      const progress = await courses.completeLesson(studentId, courseId, lessonId, registrarSalto);
      const nextTarget = progress.nextLessonId === null ? null : { courseId, lessonId: progress.nextLessonId };
      return { ...progress, nextTarget };
    },
  };
}
