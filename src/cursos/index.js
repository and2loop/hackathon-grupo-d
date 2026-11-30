import { course, findLesson, findModuleOfLesson, findShort, getNextLesson, getShorts } from '../data/catalog.js';

export { createAsyncStorageProgressStore } from './storage.js';
export { createHttpProgressStore } from './http-storage.js';

/** @typedef {import('./storage.js').CourseProgress} CourseProgress */
/** @typedef {import('./storage.js').LessonPosition} LessonPosition */
/** @typedef {import('../data/catalog.js').Lesson} Lesson */
/** @typedef {'not_started'|'in_progress'|'completed'} CourseStatus */
/** @typedef {'pending'|'in_progress'|'completed'} LessonStatus */
/** @typedef {'video'|'shorts'} PlaybackMode */
/** @typedef {{mode: 'video', positionSeconds: number}|{mode: 'shorts', segmentId: string}} Checkpoint */
/** @typedef {Checkpoint & {courseId: string, lessonId: string}} ResumeTarget */

/**
 * @typedef {Object} CourseSummary
 * @property {string} courseId
 * @property {string} title
 * @property {CourseStatus} status
 * @property {number} completedLessons
 * @property {number} totalLessons
 * @property {number|null} resumeLessonOrdinal Posición en el curso, desde uno.
 * @property {string} progressLabel Texto para la tarjeta.
 */

const lessons = course.modules.flatMap((module) => module.lessons);

const errorMessages = {
  INVALID_STUDENT: 'No se ha podido identificar al alumno.',
  COURSE_NOT_FOUND: 'No se ha encontrado el curso.',
  LESSON_NOT_FOUND: 'No se ha encontrado la lección en el curso.',
  INVALID_MODE: 'El modo de reproducción no está disponible.',
  INVALID_POSITION: 'El punto de reproducción está fuera del vídeo.',
  INVALID_SEGMENT: 'El short no está disponible en esta lección.',
  NOT_ENROLLED: 'Empieza el curso antes de guardar tu progreso.',
  STORAGE_ERROR: 'No se ha podido acceder al progreso guardado. Inténtalo de nuevo.',
};

export class CoursesError extends Error {
  /** @param {keyof typeof errorMessages} code */
  constructor(code) {
    super(errorMessages[code]);
    this.name = 'CoursesError';
    this.code = code;
  }
}

function validateStudent(studentId) {
  if (typeof studentId !== 'string' || !studentId.trim()) throw new CoursesError('INVALID_STUDENT');
}

function validateCourse(studentId, courseId) {
  validateStudent(studentId);
  if (courseId !== course.id) throw new CoursesError('COURSE_NOT_FOUND');
}

function requireLesson(lessonId) {
  const lesson = findLesson(lessonId);
  if (!lesson || !findModuleOfLesson(lessonId)) throw new CoursesError('LESSON_NOT_FOUND');
  return lesson;
}

/** @param {Lesson} lesson @param {number|undefined} seconds */
function isVideoPosition(lesson, seconds) {
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0 && seconds <= lesson.video.duration;
}

/** @param {Lesson} lesson @param {string|undefined} segmentId */
function resolveShortId(lesson, segmentId) {
  if (typeof segmentId !== 'string') return undefined;
  const match = findShort(segmentId);
  if (match?.lesson.id === lesson.id) return match.short.id;

  // El catálogo v1 identificaba cada short por el tramo completo.
  return getShorts(lesson.id).find((short) => short.segmentId === segmentId)?.id;
}

/** @param {Lesson} lesson @param {LessonPosition|undefined} position */
function videoPosition(lesson, position) {
  if (position?.videoId !== undefined && position.videoId !== lesson.video.youtubeId) return undefined;
  return isVideoPosition(lesson, position?.positionSeconds) ? position.positionSeconds : undefined;
}

/** @param {Lesson} lesson @param {LessonPosition|undefined} position */
function hasPosition(lesson, position) {
  return videoPosition(lesson, position) !== undefined || resolveShortId(lesson, position?.segmentId) !== undefined;
}

/** @param {Lesson} lesson @param {boolean} completed @param {LessonPosition|undefined} position @returns {LessonStatus} */
function lessonStatus(lesson, completed, position) {
  if (completed) return 'completed';
  return hasPosition(lesson, position) ? 'in_progress' : 'pending';
}

/** @param {CourseProgress} progress */
function viewProgress(progress) {
  const completed = new Set(progress.completedLessonIds.filter((lessonId) => findLesson(lessonId)));
  const pending = lessons.find((lesson) => !completed.has(lesson.id));
  const marked = findLesson(progress.resumeLessonId);
  const resumeLesson = marked && !completed.has(marked.id) && hasPosition(marked, progress.positions[marked.id])
    ? marked
    : pending;
  const started = completed.size > 0 || lessons.some((lesson) => hasPosition(lesson, progress.positions[lesson.id]));
  const resumeLessonOrdinal = resumeLesson ? lessons.indexOf(resumeLesson) + 1 : null;

  /** @type {CourseStatus} */
  const status = !pending ? 'completed' : started ? 'in_progress' : 'not_started';
  const progressLabels = {
    not_started: 'Sin empezar',
    in_progress: `Lección ${resumeLessonOrdinal} de ${lessons.length}`,
    completed: 'Terminado',
  };

  /** @type {CourseSummary} */
  const summary = {
    courseId: course.id,
    title: course.title,
    status,
    completedLessons: completed.size,
    totalLessons: lessons.length,
    resumeLessonOrdinal,
    progressLabel: progressLabels[status],
  };

  return { completed, resumeLesson, summary };
}

/** @param {string} lessonId @param {Set<string>} completed */
function nextPendingLesson(lessonId, completed) {
  let next = getNextLesson(lessonId);
  while (next && completed.has(next.id)) next = getNextLesson(next.id);
  return next ?? lessons.find((lesson) => !completed.has(lesson.id));
}

/** @param {Lesson} lesson @param {Checkpoint} checkpoint @returns {LessonPosition} */
function validateCheckpoint(lesson, checkpoint) {
  if (checkpoint?.mode === 'video') {
    if (!isVideoPosition(lesson, checkpoint.positionSeconds)) throw new CoursesError('INVALID_POSITION');
    return { positionSeconds: checkpoint.positionSeconds, videoId: lesson.video.youtubeId };
  }
  if (checkpoint?.mode === 'shorts') {
    const segmentId = resolveShortId(lesson, checkpoint.segmentId);
    if (!segmentId) throw new CoursesError('INVALID_SEGMENT');
    return { segmentId };
  }
  throw new CoursesError('INVALID_MODE');
}

/** @param {Lesson} lesson @param {PlaybackMode} mode @param {LessonPosition|undefined} position @returns {ResumeTarget} */
function resumeTarget(lesson, mode, position) {
  const destination = { courseId: course.id, lessonId: lesson.id };
  if (mode === 'shorts') {
    const firstShort = getShorts(lesson.id)[0];
    if (firstShort) {
      const segmentId = resolveShortId(lesson, position?.segmentId) ?? firstShort.id;
      return { ...destination, mode, segmentId };
    }
  }
  return { ...destination, mode: 'video', positionSeconds: videoPosition(lesson, position) ?? 0 };
}

/**
 * Crea la API asíncrona compartida por Inicio, Cursos y Lección.
 * @param {import('./storage.js').ProgressStore} store
 */
export function createCoursesService(store) {
  async function readProgress(studentId, courseId) {
    try {
      return await store.read(studentId, courseId);
    } catch {
      throw new CoursesError('STORAGE_ERROR');
    }
  }

  /** @param {string} studentId @param {string} courseId @param {(current: CourseProgress|null) => CourseProgress} change */
  async function updateProgress(studentId, courseId, change) {
    try {
      return await store.update(studentId, courseId, change);
    } catch (error) {
      if (error instanceof CoursesError) throw error;
      throw new CoursesError('STORAGE_ERROR');
    }
  }

  return {
    privacy: store.privacy,

    /** @param {string} studentId @param {string} courseId @returns {Promise<CourseSummary>} */
    async enrollCourse(studentId, courseId) {
      validateCourse(studentId, courseId);
      const progress = await updateProgress(studentId, courseId, (current) => current ?? {
        completedLessonIds: [], resumeLessonId: null, positions: {},
      });
      return viewProgress(progress).summary;
    },

    /** @param {string} studentId @returns {Promise<{active: CourseSummary[], completed: CourseSummary[]}>} */
    async listMyCourses(studentId) {
      validateStudent(studentId);
      const progress = await readProgress(studentId, course.id);
      if (!progress) return { active: [], completed: [] };
      const { summary } = viewProgress(progress);
      return summary.status === 'completed'
        ? { active: [], completed: [summary] }
        : { active: [summary], completed: [] };
    },

    /** @param {string} studentId @param {string} courseId */
    async getCourseOutline(studentId, courseId) {
      validateCourse(studentId, courseId);
      const progress = await readProgress(studentId, courseId);
      if (!progress) return null;
      const { summary, completed } = viewProgress(progress);
      const modules = course.modules.map((module) => ({
        moduleId: module.id,
        title: module.title,
        lessons: module.lessons.map((lesson) => ({
          lessonId: lesson.id,
          title: lesson.title,
          durationSeconds: lesson.video.duration,
          status: lessonStatus(lesson, completed.has(lesson.id), progress.positions[lesson.id]),
        })),
      }));
      return { ...summary, modules };
    },

    /** @param {string} studentId @param {string} courseId @param {PlaybackMode} mode @returns {Promise<ResumeTarget|null>} */
    async getResumeTarget(studentId, courseId, mode) {
      validateCourse(studentId, courseId);
      if (mode !== 'video' && mode !== 'shorts') throw new CoursesError('INVALID_MODE');
      const progress = await readProgress(studentId, courseId);
      if (!progress) return null;
      const { resumeLesson } = viewProgress(progress);
      return resumeLesson ? resumeTarget(resumeLesson, mode, progress.positions[resumeLesson.id]) : null;
    },

    /**
     * Lee el estado y el destino de una lección concreta en la misma consulta.
     * @param {string} studentId
     * @param {string} courseId
     * @param {string} lessonId
     * @param {PlaybackMode|Checkpoint} playback Modo para reanudar, o punto explícito para abrir.
     * @returns {Promise<{target: ResumeTarget, status: LessonStatus}>}
     */
    async getLessonTarget(studentId, courseId, lessonId, playback) {
      validateCourse(studentId, courseId);
      const lesson = requireLesson(lessonId);
      const mode = typeof playback === 'string' ? playback : playback?.mode;
      if (mode !== 'video' && mode !== 'shorts') throw new CoursesError('INVALID_MODE');
      const explicit = typeof playback === 'string' ? undefined : validateCheckpoint(lesson, playback);
      const progress = await readProgress(studentId, courseId);
      if (!progress) throw new CoursesError('NOT_ENROLLED');
      const saved = progress.positions[lessonId];
      return {
        target: resumeTarget(lesson, mode, explicit ?? saved),
        status: lessonStatus(lesson, progress.completedLessonIds.includes(lessonId), saved),
      };
    },

    /** @param {string} studentId @param {string} courseId @param {string} lessonId @param {Checkpoint} checkpoint */
    async saveLessonPosition(studentId, courseId, lessonId, checkpoint) {
      validateCourse(studentId, courseId);
      const lesson = requireLesson(lessonId);
      const position = validateCheckpoint(lesson, checkpoint);
      const progress = await updateProgress(studentId, courseId, (current) => {
        if (!current) throw new CoursesError('NOT_ENROLLED');
        return {
          ...current,
          resumeLessonId: current.completedLessonIds.includes(lessonId) ? current.resumeLessonId : lessonId,
          positions: { ...current.positions, [lessonId]: { ...current.positions[lessonId], ...position } },
        };
      });
      return viewProgress(progress).summary;
    },

    /**
     * @param {string} studentId
     * @param {string} courseId
     * @param {string} lessonId
     * @param {() => Promise<void>} [onCompleted] Se ejecuta tras guardar una lección recién completada.
     */
    async completeLesson(studentId, courseId, lessonId, onCompleted) {
      validateCourse(studentId, courseId);
      requireLesson(lessonId);
      let completedNow = false;
      const progress = await updateProgress(studentId, courseId, (current) => {
        if (!current) throw new CoursesError('NOT_ENROLLED');
        completedNow = !current.completedLessonIds.includes(lessonId);
        if (!completedNow) return current;
        return {
          ...current,
          completedLessonIds: [...current.completedLessonIds, lessonId],
          resumeLessonId: current.resumeLessonId === lessonId ? null : current.resumeLessonId,
        };
      });
      if (completedNow && onCompleted) await onCompleted();
      const { summary, completed } = viewProgress(progress);
      return { ...summary, nextLessonId: nextPendingLesson(lessonId, completed)?.id ?? null };
    },
  };
}
