import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CoursesError, createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { course, findLesson, getSegments, getShorts } from '../../src/data/catalog.js';
import { createHomeService } from '../../src/inicio/index.js';
import { fileStorage } from '../cursos/file-storage.mjs';

const studentId = 'alumno-a';
const courseId = course.id;
const lessons = course.modules.flatMap((module) => module.lessons);
const emptyDiscovery = { newCourses: [], trending: [], promoted: [], explore: [] };
const emptyHome = { continuation: null, discovery: emptyDiscovery };
const javaCard = {
  courseId,
  title: course.title,
  channel: course.channel,
  description: null,
  totalLessons: 15,
};
const newHome = { continuation: null, discovery: { ...emptyDiscovery, explore: [javaCard] } };
const video = (lessonId, positionSeconds) => ({ courseId, lessonId, mode: 'video', positionSeconds });

function inMemory() {
  const entries = new Map();
  return {
    entries,
    async getItem(key) { return entries.get(key) ?? null; },
    async setItem(key, value) { entries.set(key, value); },
  };
}

function services(backend = inMemory()) {
  const store = createAsyncStorageProgressStore(backend);
  const courses = createCoursesService(store);
  return { store, courses, home: createHomeService(courses) };
}

test('un alumno nuevo descubre Java y refrescar Inicio no escribe', async (t) => {
  const backend = inMemory();
  const writes = t.mock.method(backend, 'setItem');
  const { home } = services(backend);
  assert.deepEqual(await home.getHome(studentId), newHome);
  assert.deepEqual(await home.getHome(studentId), newHome);
  assert.equal(writes.mock.callCount(), 0);
});

test('cada bandera editorial activa su lista y una inscripción retira el curso de todas', async (t) => {
  const flags = { isNew: course.isNew, trending: course.trending, promoted: course.promoted };
  t.after(() => { Object.assign(course, flags); });
  const { home } = services();

  for (const [flag, category] of [['isNew', 'newCourses'], ['trending', 'trending'], ['promoted', 'promoted']]) {
    course[flag] = true;
    assert.deepEqual((await home.getHome(studentId)).discovery, { ...emptyDiscovery, [category]: [javaCard] });
    course[flag] = false;
  }

  Object.assign(course, { isNew: true, trending: true, promoted: true });
  assert.deepEqual((await home.getHome(studentId)).discovery, {
    newCourses: [javaCard], trending: [javaCard], promoted: [javaCard], explore: [],
  });
  await home.startCourse(studentId, courseId);
  assert.deepEqual((await home.getHome(studentId)).discovery, emptyDiscovery);
});

test('un doble toque inscribe una vez y al reabrir Inicio y Mis cursos reanudan en el segundo 42', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), '480-inicio-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const backend = fileStorage(directory);
  const writes = t.mock.method(backend, 'setItem');
  const { courses, home } = services(backend);

  const starts = await Promise.all([home.startCourse(studentId, courseId), home.startCourse(studentId, courseId)]);
  assert.deepEqual(starts, [video('1.1', 0), video('1.1', 0)]);
  const { active } = await courses.listMyCourses(studentId);
  assert.equal(active.length, 1);
  assert.equal(active[0].progressLabel, 'Sin empezar');
  const before = await home.getHome(studentId);
  assert.deepEqual(before.continuation, {
    status: 'not_started', courseId, courseTitle: course.title, lessonId: '1.1', lessonTitle: findLesson('1.1').title,
    positionSeconds: 0, durationSeconds: 789, remainingSeconds: 789,
  });
  assert.deepEqual(before.discovery, emptyDiscovery);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('1.1', 0));
  assert.equal((await courses.listMyCourses(studentId)).active[0].status, 'not_started');
  assert.equal(writes.mock.callCount(), 1);

  await courses.saveLessonPosition(studentId, courseId, '1.1', { mode: 'video', positionSeconds: 42 });
  const reopened = services(fileStorage(directory));
  assert.deepEqual((await reopened.home.getHome(studentId)).continuation, {
    ...before.continuation, status: 'in_progress', positionSeconds: 42, remainingSeconds: 747,
  });
  assert.deepEqual(await reopened.home.continueCourse(studentId, courseId), video('1.1', 42));
  assert.deepEqual(await reopened.courses.getResumeTarget(studentId, courseId, 'video'), video('1.1', 42));
  assert.deepEqual(await reopened.home.getHome('alumno-b'), newHome);
});

test('llegar al final del vídeo conserva Continuar hasta la confirmación de Lección', async () => {
  const { courses, home } = services();
  await home.startCourse(studentId, courseId);
  await courses.saveLessonPosition(studentId, courseId, '1.1', { mode: 'video', positionSeconds: 789 });
  const { continuation } = await home.getHome(studentId);
  assert.equal(continuation.status, 'in_progress');
  assert.equal(continuation.remainingSeconds, 0);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('1.1', 789));
});

test('al volver desde Lección se ofrece la siguiente pendiente y terminar retira la tarjeta', async () => {
  const { courses, home } = services();
  await home.startCourse(studentId, courseId);
  await courses.completeLesson(studentId, courseId, '1.1');
  await courses.completeLesson(studentId, courseId, '1.2');
  const { continuation } = await home.getHome(studentId);
  assert.deepEqual(continuation, {
    status: 'in_progress', courseId, courseTitle: course.title, lessonId: '2.1', lessonTitle: findLesson('2.1').title,
    positionSeconds: 0, durationSeconds: findLesson('2.1').video.duration, remainingSeconds: findLesson('2.1').video.duration,
  });
  assert.equal((await courses.listMyCourses(studentId)).active[0].resumeLessonOrdinal, 3);

  for (const lesson of lessons.slice(2)) await courses.completeLesson(studentId, courseId, lesson.id);
  assert.equal(await home.continueCourse(studentId, continuation.courseId), null);
  assert.equal(await home.startCourse(studentId, continuation.courseId), null);
  assert.deepEqual(await home.getHome(studentId), emptyHome);
  assert.equal((await courses.listMyCourses(studentId)).completed[0].status, 'completed');
  assert.equal((await courses.getCourseOutline(studentId, courseId)).modules[0].lessons[0].status, 'completed');
});

test('el último short mantiene la lección al volver a vídeo con un marcador v2 o v1 equivalente', async (t) => {
  const backend = inMemory();
  const writes = t.mock.method(backend, 'setItem');
  const { courses, home } = services(backend);
  const short = getShorts('2.1')[1];
  await home.startCourse(studentId, courseId);
  await courses.saveLessonPosition(studentId, courseId, '2.1', { mode: 'shorts', segmentId: short.id });
  assert.equal((await home.getHome(studentId)).continuation.status, 'in_progress');
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('2.1', 0));

  const [key] = backend.entries.keys();
  const entry = JSON.parse(backend.entries.get(key));
  entry.positions['2.1'].segmentId = short.segmentId;
  await backend.setItem(key, JSON.stringify(entry));
  const beforeReads = writes.mock.callCount();
  assert.equal((await home.getHome(studentId)).continuation.lessonId, '2.1');
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('2.1', 0));
  assert.deepEqual(await courses.getResumeTarget(studentId, courseId, 'shorts'), {
    courseId, lessonId: '2.1', mode: 'shorts', segmentId: short.id,
  });
  assert.equal(writes.mock.callCount(), beforeReads);
});

test('un short antiguo sin equivalente conserva el segundo de vídeo válido y las lecciones completadas', async () => {
  const backend = inMemory();
  const { courses, home } = services(backend);
  const previousLesson = '2.1';
  const shortIds = new Set(getShorts(previousLesson).map((short) => short.segmentId));
  const legacySegment = getSegments(previousLesson).find((segment) => !shortIds.has(segment.id));
  await home.startCourse(studentId, courseId);
  const [key] = backend.entries.keys();
  await backend.setItem(key, JSON.stringify({
    completedLessonIds: ['1.1'],
    resumeLessonId: previousLesson,
    positions: {
      '1.2': { positionSeconds: 42, videoId: findLesson('1.2').video.youtubeId },
      [previousLesson]: { segmentId: legacySegment.id },
    },
  }));

  assert.equal((await home.getHome(studentId)).continuation.status, 'in_progress');
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('1.2', 42));
  assert.equal((await courses.listMyCourses(studentId)).active[0].completedLessons, 1);
});

test('Inicio propaga errores en español y reintentar tras inscribirse conserva inscripción y progreso', async (t) => {
  const backend = inMemory();
  const writes = t.mock.method(backend, 'setItem');
  const { store, courses, home } = services(backend);
  await assert.rejects(home.getHome(' '), {
    name: 'CoursesError', code: 'INVALID_STUDENT', message: 'No se ha podido identificar al alumno.',
  });
  await assert.rejects(home.startCourse(studentId, 'desconocido'), {
    name: 'CoursesError', code: 'COURSE_NOT_FOUND', message: 'No se ha encontrado el curso.',
  });

  const expectStorageError = (error) => error instanceof CoursesError && error.code === 'STORAGE_ERROR'
    && error.message === 'No se ha podido acceder al progreso guardado. Inténtalo de nuevo.';
  const failRead = () => t.mock.method(store, 'read', async () => { throw new Error('disco no disponible'); }, { times: 1 });
  failRead();
  await assert.rejects(home.startCourse(studentId, courseId), expectStorageError);
  assert.equal((await courses.listMyCourses(studentId)).active.length, 1);
  await courses.saveLessonPosition(studentId, courseId, '1.1', { mode: 'video', positionSeconds: 42 });
  assert.deepEqual(await home.startCourse(studentId, courseId), video('1.1', 42));
  assert.equal(writes.mock.callCount(), 2);

  failRead();
  await assert.rejects(home.getHome(studentId), expectStorageError);
  assert.equal((await home.getHome(studentId)).continuation.positionSeconds, 42);
});
