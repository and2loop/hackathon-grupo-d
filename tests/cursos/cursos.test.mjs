import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CoursesError, createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { course, findLesson, getQuestionTarget, getShorts } from '../../src/data/catalog.js';
import { fileStorage } from './file-storage.mjs';

const studentId = 'alumno-a';
const secondStudentId = 'alumno-b';
const courseId = course.id;
const allLessons = course.modules.flatMap((module) => module.lessons);

function memoryStorage() {
  const entries = new Map();
  return {
    entries,
    getItem: async (key) => entries.get(key) ?? null,
    setItem: async (key, value) => { entries.set(key, value); },
  };
}

const service = (backend = memoryStorage()) => createCoursesService(createAsyncStorageProgressStore(backend));
const video = (positionSeconds) => ({ mode: 'video', positionSeconds });
const shorts = (segmentId) => ({ mode: 'shorts', segmentId });
const isError = (code) => (error) => error instanceof CoursesError && error.code === code && Boolean(error.message);

test('la inscripción es idempotente y las lecturas conservan el estado y el orden del catálogo', async (t) => {
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const courses = service(backend);
  assert.deepEqual(await courses.listMyCourses(studentId), { active: [], completed: [] });
  assert.equal(await courses.getCourseOutline(studentId, courseId), null);
  assert.equal(await courses.getResumeTarget(studentId, courseId, 'video'), null);

  const enrolled = await courses.enrollCourse(studentId, courseId);
  assert.deepEqual(await courses.enrollCourse(studentId, courseId), enrolled);
  assert.equal(enrolled.progressLabel, 'Sin empezar');
  assert.equal(enrolled.status, 'not_started');
  assert.equal(enrolled.resumeLessonOrdinal, 1);
  assert.deepEqual(await courses.listMyCourses(studentId), { active: [enrolled], completed: [] });
  const outline = await courses.getCourseOutline(studentId, courseId);
  assert.deepEqual(outline.modules, course.modules.map((module) => ({
    moduleId: module.id,
    title: module.title,
    lessons: module.lessons.map((lesson) => ({
      lessonId: lesson.id,
      title: lesson.title,
      durationSeconds: lesson.video.duration,
      status: 'pending',
    })),
  })));
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'video'), {
    courseId, lessonId: '1.1', ...video(0),
  });
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'shorts'), {
    courseId, lessonId: '1.1', ...shorts(getShorts('1.1')[0].id),
  });
  assert.equal(writes.mock.callCount(), 1);

  await courses.saveLessonPosition(studentId, courseId, '1.1', video(0));
  assert.equal((await courses.listMyCourses(studentId)).active[0].progressLabel, 'Lección 1 de 15');
  assert.equal((await courses.getCourseOutline(studentId, courseId)).modules[0].lessons[0].status, 'in_progress');
});

test('reabre desde disco los dos modos y conserva el aislamiento entre alumnos', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), '480-cursos-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const before = service(fileStorage(directory));
  const segmentId = getShorts('1.2')[1].id;
  await before.enrollCourse(studentId, courseId);
  await before.enrollCourse(secondStudentId, courseId);
  await before.saveLessonPosition(studentId, courseId, '1.2', video(42));
  await before.saveLessonPosition(studentId, courseId, '1.2', shorts(segmentId));
  await before.saveLessonPosition(secondStudentId, courseId, '1.1', video(9));

  const reopened = service(fileStorage(directory));
  assert.equal((await reopened.listMyCourses(studentId)).active[0].progressLabel, 'Lección 2 de 15');
  assert.equal((await reopened.getCourseOutline(studentId, courseId)).modules[0].lessons[1].status, 'in_progress');
  assert.deepEqual(await reopened.getResumeTarget(studentId, courseId, 'video'), {
    courseId, lessonId: '1.2', ...video(42),
  });
  assert.deepEqual(await reopened.getResumeTarget(studentId, courseId, 'shorts'), {
    courseId, lessonId: '1.2', ...shorts(segmentId),
  });
  assert.deepEqual(await reopened.getResumeTarget(secondStudentId, courseId, 'video'), {
    courseId, lessonId: '1.1', ...video(9),
  });
});

test('solo una confirmación completa la lección y el avance cruza módulos', async (t) => {
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const courses = service(backend);
  await courses.enrollCourse(studentId, courseId);
  assert.equal((await courses.completeLesson(studentId, courseId, '1.1')).nextLessonId, '1.2');
  assert.deepEqual(findLesson('1.2').questions, []);

  const segment = getQuestionTarget({ segmentId: getShorts('1.2')[1].id });
  await courses.saveLessonPosition(studentId, courseId, '1.2', video(0));
  // Test deriva el tramo del fallo y abre el vídeo sin confirmar la lección.
  await courses.saveLessonPosition(studentId, courseId, '1.2', video(segment.start));
  const pending = await courses.saveLessonPosition(studentId, courseId, '1.2', shorts(segment.id));
  assert.equal(pending.completedLessons, 1);
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'video'), {
    courseId, lessonId: '1.2', ...video(segment.start),
  });

  const complete = await courses.completeLesson(studentId, courseId, '1.2');
  assert.equal(complete.completedLessons, 2);
  assert.equal(complete.nextLessonId, '2.1');
  assert.equal(complete.progressLabel, 'Lección 3 de 15');
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'video'), {
    courseId, lessonId: '2.1', ...video(0),
  });
  const writeCount = writes.mock.callCount();
  assert.deepEqual(await courses.completeLesson(studentId, courseId, '1.2'), complete);
  assert.deepEqual(await courses.enrollCourse(studentId, courseId), (await courses.listMyCourses(studentId)).active[0]);
  assert.equal(writes.mock.callCount(), writeCount);
});

test('acabar todas las lecciones mueve el curso a terminados y permite repasar', async () => {
  const courses = service();
  await courses.enrollCourse(studentId, courseId);
  for (const lesson of allLessons.slice(1, -1)) {
    await courses.completeLesson(studentId, courseId, lesson.id);
  }
  assert.equal((await courses.completeLesson(studentId, courseId, allLessons.at(-1).id)).nextLessonId, '1.1');
  assert.equal((await courses.getResumeTarget(studentId, courseId, 'video')).lessonId, '1.1');
  const final = await courses.completeLesson(studentId, courseId, '1.1');
  assert.equal(final.nextLessonId, null);
  assert.equal(final.completedLessons, 15);

  await courses.saveLessonPosition(studentId, courseId, '1.2', video(42));
  const list = await courses.listMyCourses(studentId);
  assert.equal(list.active.length, 0);
  assert.equal(list.completed.length, 1);
  assert.equal(list.completed[0].status, 'completed');
  assert.equal(list.completed[0].resumeLessonOrdinal, null);
  assert.equal(await courses.getResumeTarget(studentId, courseId, 'shorts'), null);
  assert.equal((await courses.getCourseOutline(studentId, courseId)).modules[0].lessons[1].status, 'completed');
});

test('los IDs y puntos inválidos se rechazan sin escribir cambios', async (t) => {
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const courses = service(backend);
  await assert.rejects(courses.listMyCourses(''), isError('INVALID_STUDENT'));
  await assert.rejects(courses.enrollCourse(studentId, 'otro-curso'), isError('COURSE_NOT_FOUND'));
  await assert.rejects(courses.saveLessonPosition(studentId, courseId, '1.2', video(42)), isError('NOT_ENROLLED'));
  await assert.rejects(courses.completeLesson(studentId, courseId, '1.2'), isError('NOT_ENROLLED'));
  await courses.enrollCourse(studentId, courseId);
  await courses.saveLessonPosition(studentId, courseId, '1.2', video(42));

  await assert.rejects(courses.completeLesson(studentId, courseId, 'desconocida'), isError('LESSON_NOT_FOUND'));
  await assert.rejects(courses.getResumeTarget(studentId, courseId, 'audio'), isError('INVALID_MODE'));
  await assert.rejects(courses.saveLessonPosition(studentId, courseId, '1.2', shorts(getShorts('1.1')[0].id)),
    isError('INVALID_SEGMENT'));
  for (const seconds of [-1, NaN, Infinity, findLesson('1.2').video.duration + 1]) {
    await assert.rejects(courses.saveLessonPosition(studentId, courseId, '1.2', video(seconds)),
      isError('INVALID_POSITION'));
  }
  assert.equal(writes.mock.callCount(), 2);
  assert.equal((await courses.getResumeTarget(studentId, courseId, 'video')).positionSeconds, 42);
});

test('un marcador obsoleto vuelve a la primera pendiente y se conservan los datos válidos', async () => {
  const backend = memoryStorage();
  const courses = service(backend);
  await courses.enrollCourse(studentId, courseId);
  const [key] = backend.entries.keys();
  const segmentId = getShorts('2.1')[1].id;
  const validVideo = { videoId: findLesson('1.2').video.youtubeId, positionSeconds: 42 };
  await backend.setItem(key, JSON.stringify({
    completedLessonIds: ['1.1', '1.1', 'lección-eliminada'],
    resumeLessonId: '3.1',
    positions: {
      '1.2': { ...validVideo, segmentId: 'short-eliminado' },
      '2.1': { segmentId, videoId: 'video-anterior', positionSeconds: 55 },
      '3.1': { segmentId: 'short-eliminado', positionSeconds: findLesson('3.1').video.duration + 1 },
    },
  }));

  const resumeVideo = await courses.getResumeTarget(studentId, courseId, 'video');
  assert.deepEqual(resumeVideo, { courseId, lessonId: '1.2', ...video(42) });
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'shorts'), {
    courseId, lessonId: '1.2', ...shorts(getShorts('1.2')[0].id),
  });
  assert.equal((await courses.listMyCourses(studentId)).active[0].completedLessons, 1);
  await courses.saveLessonPosition(studentId, courseId, '2.1', shorts(segmentId));
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'video'), {
    courseId, lessonId: '2.1', ...video(0),
  });
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'shorts'), {
    courseId, lessonId: '2.1', ...shorts(segmentId),
  });
});

test('solicitar shorts para una lección sin shorts devuelve un punto de vídeo', async (t) => {
  const lesson = findLesson('1.1');
  const segments = lesson.sections.flatMap((section) => section.segments);
  const previous = segments.map((segment) => segment.isShort);
  t.after(() => segments.forEach((segment, index) => { segment.isShort = previous[index]; }));
  segments.forEach((segment) => { segment.isShort = false; });

  const courses = service();
  await courses.enrollCourse(studentId, courseId);
  await courses.saveLessonPosition(studentId, courseId, lesson.id, video(9));
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'shorts'), {
    courseId, lessonId: lesson.id, ...video(9),
  });
  await assert.rejects(courses.saveLessonPosition(studentId, courseId, lesson.id, shorts(segments[0].id)),
    isError('INVALID_SEGMENT'));
});

test('los fallos de almacenamiento conservan el último dato y permiten reintentar', async (t) => {
  const backend = memoryStorage();
  const courses = service(backend);
  await courses.enrollCourse(studentId, courseId);
  await courses.saveLessonPosition(studentId, courseId, '1.2', video(42));
  const [key] = backend.entries.keys();
  const before = backend.entries.get(key);
  t.mock.method(backend, 'setItem', async () => { throw new Error('disco lleno'); }, { times: 1 });
  await assert.rejects(courses.saveLessonPosition(studentId, courseId, '1.2', video(43)), isError('STORAGE_ERROR'));
  assert.equal(backend.entries.get(key), before);
  t.mock.method(backend, 'getItem', async () => { throw new Error('error de lectura'); }, { times: 1 });
  await assert.rejects(courses.listMyCourses(studentId), isError('STORAGE_ERROR'));
  assert.equal((await courses.getResumeTarget(studentId, courseId, 'video')).positionSeconds, 42);
  await courses.saveLessonPosition(studentId, courseId, '1.2', video(44));
  assert.equal((await courses.getResumeTarget(studentId, courseId, 'video')).positionSeconds, 44);
});

test('las escrituras concurrentes conservan ambos modos, la finalización y la lección activa', async () => {
  const backend = memoryStorage();
  const first = service(backend);
  const second = service(backend);
  const segmentId = getShorts('1.2')[1].id;
  await first.enrollCourse(studentId, courseId);
  await Promise.all([
    first.saveLessonPosition(studentId, courseId, '1.2', video(42)),
    second.completeLesson(studentId, courseId, '1.1'),
    second.saveLessonPosition(studentId, courseId, '1.2', shorts(segmentId)),
  ]);
  assert.equal((await first.listMyCourses(studentId)).active[0].completedLessons, 1);
  assert.equal((await second.getResumeTarget(studentId, courseId, 'video')).positionSeconds, 42);
  assert.equal((await second.getResumeTarget(studentId, courseId, 'shorts')).segmentId, segmentId);

  await Promise.all([
    first.completeLesson(studentId, courseId, '1.2'),
    second.saveLessonPosition(studentId, courseId, '1.2', video(43)),
  ]);
  const [record] = backend.entries.values();
  assert.deepEqual(JSON.parse(record).positions['1.2'], {
    videoId: findLesson('1.2').video.youtubeId, positionSeconds: 43, segmentId,
  });
  assert.deepEqual(await first.getResumeTarget(studentId, courseId, 'video'), {
    courseId, lessonId: '2.1', ...video(0),
  });
});
