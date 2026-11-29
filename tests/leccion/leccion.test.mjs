import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { course, findLesson, findModuleOfLesson, findSegment, getSegments, getShorts } from '../../src/data/catalog.js';
import { createHomeService } from '../../src/inicio/index.js';
import { CoursesError, createLessonService, LessonError, secondsToMMSS } from '../../src/leccion/index.js';
import { fileStorage } from '../cursos/file-storage.mjs';

const studentId = 'alumno-a';
const courseId = 'java-desde-0';
const presentationLessonId = '1.1';
const presentationShort = '1.1.2-a-s';
const presentationSegment = '1.1.2-a';

const ids = (lessonId) => ({ courseId, lessonId });
const video = (lessonId, positionSeconds) => ({ ...ids(lessonId), mode: 'video', positionSeconds });
const shorts = (lessonId, segmentId) => ({ ...ids(lessonId), mode: 'shorts', segmentId });
const courseError = (code) => (error) => error instanceof CoursesError && error.code === code;
const lessonError = (code) => (error) => error instanceof LessonError && error.code === code;

// Con banco de preguntas, una lección solo se completa aprobando su test; sin banco (1.1), viendo el vídeo.
const confirmation = (lessonId) => (findLesson(lessonId).questions.length > 0 ? 'test_passed' : 'video_finished');

function memoryStorage() {
  const entries = new Map();
  return {
    entries,
    async getItem(key) { return entries.get(key) ?? null; },
    async setItem(key, value) { entries.set(key, value); },
  };
}

function services(backend = memoryStorage()) {
  const courses = createCoursesService(createAsyncStorageProgressStore(backend));
  return { courses, home: createHomeService(courses), lesson: createLessonService(courses) };
}

function withQuestion(t, lessonId, segmentId) {
  const lesson = findLesson(lessonId);
  const previous = lesson.questions;
  const question = {
    id: `${lessonId}-q-prueba`,
    prompt: 'Pregunta del banco de prueba',
    options: ['Primera opción', 'Segunda opción'],
    correct: 0,
    segmentId,
    explanation: 'Explicación de prueba.',
  };
  lesson.questions = [question];
  t.after(() => { lesson.questions = previous; });
  return question;
}

test('Inicio abre una ficha sin escribir y recupera 00:42 de 13:09 al reabrir desde disco', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), '480-leccion-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const backend = fileStorage(directory);
  const writes = t.mock.method(backend, 'setItem');
  const { home, courses, lesson } = services(backend);

  const target = await home.startCourse(studentId, courseId);
  assert.deepEqual(target, video(presentationLessonId, 0));
  const module = findModuleOfLesson(presentationLessonId);
  assert.deepEqual(await lesson.loadLesson(studentId, target), {
    course: { id: courseId, title: course.title },
    module: { id: module.id, title: module.title },
    lesson: { id: presentationLessonId, title: 'Presentación del curso', status: 'pending' },
    video: { youtubeId: 'NFDjCN4r_68', durationSeconds: 789 },
    positionSeconds: 0,
    target,
    sections: [
      { id: '1.1.1', title: 'El profesor y el formato del curso', positionSeconds: 0 },
      { id: '1.1.2', title: 'Qué vas a aprender en este curso', positionSeconds: 120 },
      { id: '1.1.3', title: 'Por qué Java', positionSeconds: 204 },
      { id: '1.1.4', title: 'Índice del curso', positionSeconds: 407 },
    ],
    shorts: { available: true, count: 1 },
    test: { available: false, count: 0 },
  });
  assert.equal((await courses.listMyCourses(studentId)).active[0].progressLabel, 'Sin empezar');
  assert.equal(writes.mock.callCount(), 1);
  assert.equal((await lesson.savePosition(studentId, target)).status, 'in_progress');
  await lesson.savePosition(studentId, video(presentationLessonId, 42));

  const secondStudent = 'alumno-b';
  await home.startCourse(secondStudent, courseId);
  await lesson.savePosition(secondStudent, video(presentationLessonId, 9));

  const reopened = services(fileStorage(directory));
  assert.deepEqual(await reopened.home.continueCourse(studentId, courseId), video(presentationLessonId, 42));
  assert.deepEqual(await reopened.courses.getResumeTarget(studentId, courseId, 'video'), video(presentationLessonId, 42));
  assert.deepEqual(await reopened.home.continueCourse(secondStudent, courseId), video(presentationLessonId, 9));
  const resumed = await reopened.lesson.loadLesson(studentId, ids(presentationLessonId));
  assert.equal(resumed.lesson.status, 'in_progress');
  assert.equal(secondsToMMSS(resumed.positionSeconds), '00:42');
  assert.equal(secondsToMMSS(resumed.video.durationSeconds), '13:09');
});

test('temario y cambios de modo recuperan los marcadores propios, incluido un retroceso fraccionario', async () => {
  const { home, courses, lesson } = services();
  await home.startCourse(studentId, courseId);
  const clips = getShorts('1.2');
  assert.deepEqual((await lesson.loadLesson(studentId, { ...ids('1.2'), mode: 'shorts' })).target,
    shorts('1.2', clips[0].id));
  await lesson.savePosition(studentId, video('1.2', 80));
  await lesson.savePosition(studentId, shorts('1.2', clips[1].id));
  await lesson.savePosition(studentId, video('1.2', 12.75));
  await lesson.savePosition(studentId, video(presentationLessonId, 42));

  assert.deepEqual(await home.continueCourse(studentId, courseId), video(presentationLessonId, 42));
  assert.deepEqual(await courses.getLessonTarget(studentId, courseId, '1.2', 'video'), {
    target: video('1.2', 12.75), status: 'in_progress',
  });
  assert.deepEqual((await lesson.loadLesson(studentId, ids('1.2'))).target, video('1.2', 12.75));
  const shortView = await lesson.loadLesson(studentId, { ...ids('1.2'), mode: 'shorts' });
  assert.deepEqual(shortView.target, shorts('1.2', clips[1].id));
  assert.equal(shortView.positionSeconds, clips[1].start);
  assert.deepEqual((await lesson.loadLesson(studentId, shorts('1.2', clips[0].id))).target,
    shorts('1.2', clips[0].id));
  assert.deepEqual((await lesson.loadLesson(studentId, video('1.2', 0))).target, video('1.2', 0));
  assert.deepEqual((await lesson.loadLesson(studentId, ids('1.2'))).target, video('1.2', 12.75));
  assert.deepEqual(await home.continueCourse(studentId, courseId), video(presentationLessonId, 42));
});

test('el clip vuelve al segundo 128 y su tramo completo al 120 sin modificar el marcador', async () => {
  const { home, lesson } = services();
  await home.startCourse(studentId, courseId);
  await lesson.savePosition(studentId, video(presentationLessonId, 42));

  const clip = await lesson.videoFromShort(studentId, ids(presentationLessonId), presentationShort);
  const segment = await lesson.videoFromShort(studentId, ids(presentationLessonId), presentationShort, { fullSegment: true });
  assert.deepEqual(clip, video(presentationLessonId, 128));
  assert.deepEqual(segment, video(presentationLessonId, 120));
  assert.deepEqual((await lesson.loadLesson(studentId, clip)).target, clip);
  assert.deepEqual((await lesson.loadLesson(studentId, segment)).target, segment);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video(presentationLessonId, 42));
});

test('la consulta por lección recupera un short de un marcador v1 sin actualizar el registro', async (t) => {
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const { home, lesson } = services(backend);
  await home.startCourse(studentId, courseId);
  const [key] = backend.entries.keys();
  await backend.setItem(key, JSON.stringify({
    completedLessonIds: [],
    resumeLessonId: '1.2',
    positions: { '1.1': { positionSeconds: 42, segmentId: presentationSegment }, '1.2': { positionSeconds: 3 } },
  }));

  const card = await lesson.loadLesson(studentId, { ...ids(presentationLessonId), mode: 'shorts' });
  assert.deepEqual(card.target, shorts(presentationLessonId, presentationShort));
  assert.equal(card.lesson.status, 'in_progress');
  assert.deepEqual((await lesson.loadLesson(studentId, ids(presentationLessonId))).target, video(presentationLessonId, 42));
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('1.2', 3));
  assert.equal(writes.mock.callCount(), 2);
});

test('si faltan clips se ofrece el vídeo de esa lección con su propio segundo', async (t) => {
  const presentation = findLesson(presentationLessonId);
  const previous = presentation.shorts;
  presentation.shorts = [];
  t.after(() => { presentation.shorts = previous; });
  const { home, lesson } = services();
  await home.startCourse(studentId, courseId);
  await lesson.savePosition(studentId, video(presentationLessonId, 42));
  await lesson.savePosition(studentId, video('1.2', 10));

  const fallback = await lesson.loadLesson(studentId, { ...ids(presentationLessonId), mode: 'shorts' });
  assert.deepEqual(fallback.shorts, { available: false, count: 0 });
  assert.deepEqual(fallback.target, video(presentationLessonId, 42));
});

test('la ficha, el guardado y el salto de repaso funcionan con los datos empaquetados', async () => {
  const { home, courses, lesson } = services();
  await home.startCourse(studentId, courseId);
  assert.equal((await lesson.loadLesson(studentId, ids(presentationLessonId))).video.youtubeId, 'NFDjCN4r_68');
  assert.equal((await courses.listMyCourses(studentId)).active[0].progressLabel, 'Sin empezar');
  await lesson.savePosition(studentId, video(presentationLessonId, 42));
  const target = await lesson.reviewQuestion(studentId, ids(presentationLessonId), presentationSegment);
  assert.deepEqual(target, {
    ...video(presentationLessonId, 120),
    segmentTitle: findSegment(presentationSegment).segment.title,
  });
  assert.equal((await lesson.loadLesson(studentId, target)).positionSeconds, 120);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video(presentationLessonId, 42));
});

test('un banco de prueba habilita Test previo y final, el fallo permite volver y el aprobado previo avanza', async (t) => {
  const segment = getSegments(presentationLessonId).find(({ id }) => id !== presentationSegment);
  const question = withQuestion(t, presentationLessonId, segment.id);
  assert.equal(getShorts(presentationLessonId).some((short) => short.segmentId === question.segmentId), false);
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const { home, courses, lesson } = services(backend);
  const earlyPass = 'alumno-aprobado';
  await home.startCourse(studentId, courseId);
  await home.startCourse(earlyPass, courseId);

  const action = await lesson.openTest(studentId, ids(presentationLessonId), 'before_video');
  assert.deepEqual(action, {
    available: true, count: 1,
    target: { ...ids(presentationLessonId), screen: 'test', entry: 'before_video' },
  });
  assert.deepEqual((await lesson.loadLesson(studentId, ids(presentationLessonId))).test, { available: true, count: 1 });
  assert.equal(writes.mock.callCount(), 2);
  assert.equal((await courses.listMyCourses(studentId)).active[0].progressLabel, 'Sin empezar');
  await lesson.savePosition(studentId, video(presentationLessonId, 42));
  const review = await lesson.reviewQuestion(studentId, action.target, question.segmentId);
  assert.deepEqual(review, { ...video(presentationLessonId, segment.start), segmentTitle: segment.title });
  assert.notEqual(review.positionSeconds, 42);
  assert.deepEqual((await lesson.loadLesson(studentId, review)).target, video(presentationLessonId, segment.start));
  assert.deepEqual(await lesson.openTest(studentId, action.target, action.target.entry), action);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video(presentationLessonId, 42));
  assert.equal((await courses.listMyCourses(studentId)).active[0].completedLessons, 0);

  const end = await lesson.finishVideo(studentId, ids(presentationLessonId));
  assert.equal(end.progress.completedLessons, 0);
  assert.equal(end.canConfirm, false);
  assert.deepEqual(end.test, {
    available: true, count: 1,
    target: { ...ids(presentationLessonId), screen: 'test', entry: 'after_video' },
  });
  await assert.rejects(lesson.confirmAndContinue(studentId, ids(presentationLessonId), 'video_finished'),
    lessonError('INVALID_CONFIRMATION'));
  assert.ok((await lesson.openTest(earlyPass, ids(presentationLessonId), 'before_video')).target);
  const passed = await lesson.confirmAndContinue(earlyPass, action.target, 'test_passed');
  assert.equal(passed.completedLessons, 1);
  assert.equal(passed.nextLessonId, '1.2');
  assert.deepEqual(passed.nextTarget, ids('1.2'));
  assert.deepEqual(await home.continueCourse(earlyPass, courseId), video('1.2', 0));
  assert.deepEqual((await lesson.loadLesson(earlyPass, ids(presentationLessonId))).target, video(presentationLessonId, 0));
});

test('sin preguntas se confirma tras guardar el final y se avanza a través del temario', async () => {
  const { home, courses, lesson } = services();
  await home.startCourse(studentId, courseId);
  const emptyTest = { available: false, count: 0, target: null };
  assert.deepEqual(await lesson.openTest(studentId, ids(presentationLessonId), 'before_video'), emptyTest);
  await assert.rejects(lesson.confirmAndContinue(studentId, ids(presentationLessonId), 'video_finished'),
    lessonError('INVALID_CONFIRMATION'));
  const ended = await lesson.finishVideo(studentId, ids(presentationLessonId));
  assert.equal(ended.progress.completedLessons, 0);
  assert.equal(ended.canConfirm, true);
  assert.deepEqual(ended.test, emptyTest);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video(presentationLessonId, 789));
  assert.equal((await lesson.loadLesson(studentId, ids(presentationLessonId))).lesson.status, 'in_progress');

  const first = await lesson.confirmAndContinue(studentId, ids(presentationLessonId), 'video_finished');
  assert.equal(first.completedLessons, 1);
  assert.deepEqual(first.nextTarget, ids('1.2'));
  assert.deepEqual(await lesson.confirmAndContinue(studentId, ids(presentationLessonId), 'video_finished'), first);

  const withTest = await lesson.finishVideo(studentId, first.nextTarget);
  assert.equal(withTest.canConfirm, false);
  await assert.rejects(lesson.confirmAndContinue(studentId, first.nextTarget, 'video_finished'),
    lessonError('INVALID_CONFIRMATION'));
  const second = await lesson.confirmAndContinue(studentId, first.nextTarget, confirmation('1.2'));
  assert.equal(second.nextLessonId, '2.1');
  assert.deepEqual((await lesson.loadLesson(studentId, second.nextTarget)).target, video('2.1', 0));

  await lesson.savePosition(studentId, video('2.1', 10));
  await lesson.savePosition(studentId, video(presentationLessonId, 8));
  assert.equal((await courses.listMyCourses(studentId)).active[0].completedLessons, 2);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('2.1', 10));

  const allLessons = course.modules.flatMap((module) => module.lessons);
  for (const { id } of allLessons.slice(3, -1)) await courses.completeLesson(studentId, courseId, id);
  const last = ids(allLessons.at(-1).id);
  await lesson.finishVideo(studentId, last);
  const wrap = await lesson.confirmAndContinue(studentId, last, confirmation(last.lessonId));
  assert.equal(wrap.nextLessonId, '2.1');
  assert.deepEqual((await lesson.loadLesson(studentId, wrap.nextTarget)).target, video('2.1', 10));

  await lesson.finishVideo(studentId, wrap.nextTarget);
  const finished = await lesson.confirmAndContinue(studentId, wrap.nextTarget, confirmation(wrap.nextTarget.lessonId));
  assert.equal(finished.status, 'completed');
  assert.equal(finished.completedLessons, 15);
  assert.equal(finished.nextLessonId, null);
  assert.equal(finished.nextTarget, null);
  assert.equal(await home.continueCourse(studentId, courseId), null);

  const replay = await lesson.loadLesson(studentId, ids(presentationLessonId));
  assert.equal(replay.lesson.status, 'completed');
  assert.deepEqual(replay.target, video(presentationLessonId, 8));
  await lesson.savePosition(studentId, replay.target);
  assert.equal((await courses.listMyCourses(studentId)).completed[0].completedLessons, 15);
  assert.equal(await home.continueCourse(studentId, courseId), null);
});

test('las rutas, los puntos y las referencias inválidas dejan la inscripción intacta', async (t) => {
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const { home, lesson } = services(backend);
  const selection = ids(presentationLessonId);
  for (const action of [
    () => lesson.loadLesson(studentId, selection),
    () => lesson.savePosition(studentId, video(presentationLessonId, 0)),
    () => lesson.finishVideo(studentId, selection),
    () => lesson.openTest(studentId, selection, 'before_video'),
    () => lesson.confirmAndContinue(studentId, selection, 'video_finished'),
  ]) {
    await assert.rejects(action, courseError('NOT_ENROLLED'));
  }
  assert.equal(writes.mock.callCount(), 0);
  await home.startCourse(studentId, courseId);
  await lesson.savePosition(studentId, video(presentationLessonId, 42));
  const before = [...backend.entries];

  for (const [route, code] of [
    [{ ...video(presentationLessonId, 9), courseId: 'otro-curso' }, 'COURSE_NOT_FOUND'],
    [video('otra-lección', 9), 'LESSON_NOT_FOUND'],
    [{ ...selection, mode: 'audio' }, 'INVALID_MODE'],
    [shorts(presentationLessonId, getShorts('1.2')[0].id), 'INVALID_SEGMENT'],
    ...[-1, NaN, Infinity, 790].map((seconds) => [video(presentationLessonId, seconds), 'INVALID_POSITION']),
  ]) {
    await assert.rejects(lesson.loadLesson(studentId, route), courseError(code));
    await assert.rejects(lesson.savePosition(studentId, route), courseError(code));
  }
  await assert.rejects(lesson.loadLesson('', selection), courseError('INVALID_STUDENT'));
  await assert.rejects(lesson.savePosition(studentId, { ...selection, mode: 'video' }), courseError('INVALID_POSITION'));
  await assert.rejects(lesson.videoFromShort(studentId, selection, getShorts('1.2')[0].id), courseError('INVALID_SEGMENT'));
  await assert.rejects(lesson.videoFromShort(studentId, selection, 'clip-inexistente'), courseError('INVALID_SEGMENT'));
  for (const segmentId of [getSegments('1.2')[0].id, presentationShort, 'tramo-inexistente']) {
    await assert.rejects(lesson.reviewQuestion(studentId, selection, segmentId), {
      name: 'LessonError', code: 'REVIEW_SEGMENT_NOT_FOUND',
      message: 'El tramo de repaso no está disponible en esta lección.',
    });
  }
  await assert.rejects(lesson.openTest(studentId, selection, 'other'), lessonError('INVALID_TEST_ENTRY'));
  await assert.rejects(lesson.confirmAndContinue(studentId, selection, 'test_passed'), lessonError('INVALID_CONFIRMATION'));
  assert.deepEqual([...backend.entries], before);
  assert.equal(writes.mock.callCount(), 2);
});

test('un fallo de guardado permite reintentar y una confirmación concurrente conserva el progreso', async (t) => {
  const backend = memoryStorage();
  const { home, lesson } = services(backend);
  const second = services(backend);
  await home.startCourse(studentId, courseId);
  await lesson.savePosition(studentId, video(presentationLessonId, 42));
  const before = [...backend.entries];
  t.mock.method(backend, 'setItem', async () => { throw new Error('disco lleno'); }, { times: 1 });
  await assert.rejects(lesson.finishVideo(studentId, ids(presentationLessonId)), {
    name: 'CoursesError', code: 'STORAGE_ERROR',
    message: 'No se ha podido acceder al progreso guardado. Inténtalo de nuevo.',
  });
  assert.deepEqual([...backend.entries], before);
  t.mock.method(backend, 'getItem', async () => { throw new Error('fallo de lectura'); }, { times: 1 });
  await assert.rejects(lesson.loadLesson(studentId, ids(presentationLessonId)), courseError('STORAGE_ERROR'));
  assert.deepEqual((await lesson.loadLesson(studentId, ids(presentationLessonId))).target, video(presentationLessonId, 42));
  assert.equal((await lesson.finishVideo(studentId, ids(presentationLessonId))).canConfirm, true);

  const [confirmed] = await Promise.all([
    lesson.confirmAndContinue(studentId, ids(presentationLessonId), 'video_finished'),
    second.lesson.savePosition(studentId, shorts(presentationLessonId, presentationShort)),
  ]);
  assert.equal(confirmed.completedLessons, 1);
  assert.deepEqual(await home.continueCourse(studentId, courseId), video('1.2', 0));
  assert.deepEqual((await second.lesson.loadLesson(studentId, ids(presentationLessonId))).target, video(presentationLessonId, 789));
  assert.deepEqual((await second.lesson.loadLesson(studentId, { ...ids(presentationLessonId), mode: 'shorts' })).target,
    shorts(presentationLessonId, presentationShort));
});
