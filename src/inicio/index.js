import { CoursesError } from '../cursos/index.js';
import { course, findLesson } from '../data/catalog.js';

/** @typedef {ReturnType<typeof import('../cursos/index.js').createCoursesService>} CoursesService */
/** @typedef {Extract<import('../cursos/index.js').ResumeTarget, { mode: 'video' }>} VideoTarget */

/**
 * @typedef {Object} CourseCard
 * @property {string} courseId
 * @property {string} title
 * @property {string} channel
 * @property {string|null} description
 * @property {number} totalLessons
 */

/**
 * @typedef {Object} Discovery
 * @property {CourseCard[]} newCourses Novedades.
 * @property {CourseCard[]} trending Tendencias.
 * @property {CourseCard[]} promoted Promocionados.
 * @property {CourseCard[]} explore Cursos sin etiqueta editorial.
 */

/**
 * @typedef {Object} Continuation
 * @property {'not_started'|'in_progress'} status
 * @property {string} courseId
 * @property {string} courseTitle
 * @property {string} lessonId
 * @property {string} lessonTitle
 * @property {number} positionSeconds
 * @property {number} durationSeconds
 * @property {number} remainingSeconds
 */

/** @typedef {{continuation: Continuation|null, discovery: Discovery}} Home */

/**
 * Consulta el Inicio del alumno con el catálogo empaquetado y el progreso local.
 * @param {Pick<CoursesService, 'listMyCourses'|'enrollCourse'|'getResumeTarget'>} courses Instancia compartida con Cursos y Lección.
 */
export function createHomeService(courses) {
  /** @param {string} studentId @param {string} courseId @returns {Promise<VideoTarget|null>} */
  async function continueCourse(studentId, courseId) {
    const target = await courses.getResumeTarget(studentId, courseId, 'video');
    return target?.mode === 'video' ? target : null;
  }

  return {
    /** @param {string} studentId @returns {Promise<Home>} */
    async getHome(studentId) {
      const { active, completed } = await courses.listMyCourses(studentId);
      /** @type {Discovery} */
      const discovery = { newCourses: [], trending: [], promoted: [], explore: [] };

      if (![...active, ...completed].some(({ courseId }) => courseId === course.id)) {
        const card = {
          courseId: course.id,
          title: course.title,
          channel: course.channel,
          description: course.description,
          totalLessons: course.modules.reduce((count, module) => count + module.lessons.length, 0),
        };
        if (course.isNew) discovery.newCourses.push(card);
        if (course.trending) discovery.trending.push(card);
        if (course.promoted) discovery.promoted.push(card);
        if (!course.isNew && !course.trending && !course.promoted) discovery.explore.push(card);
      }

      const [current] = active;
      if (!current || current.status === 'completed') return { continuation: null, discovery };

      const target = await continueCourse(studentId, current.courseId);
      if (!target) return { continuation: null, discovery };

      const lesson = findLesson(target.lessonId);
      if (!lesson) throw new CoursesError('LESSON_NOT_FOUND');
      const durationSeconds = lesson.video.duration;

      return {
        continuation: {
          status: current.status,
          courseId: target.courseId,
          courseTitle: current.title,
          lessonId: target.lessonId,
          lessonTitle: lesson.title,
          positionSeconds: target.positionSeconds,
          durationSeconds,
          remainingSeconds: Math.max(0, durationSeconds - target.positionSeconds),
        },
        discovery,
      };
    },

    /** @param {string} studentId @param {string} courseId @returns {Promise<VideoTarget|null>} */
    async startCourse(studentId, courseId) {
      await courses.enrollCourse(studentId, courseId);
      return continueCourse(studentId, courseId);
    },

    continueCourse,
  };
}
