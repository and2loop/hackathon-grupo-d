import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CoursesError, createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { course, findLesson, getAllShorts, getShortSegment, getShorts } from '../../src/data/catalog.js';
import { createLessonService } from '../../src/leccion/index.js';
import { adjacentShort, createShortsService, ShortsError } from '../../src/shorts/index.js';
import { fileStorage } from '../cursos/file-storage.mjs';

const studentId = 'alumno-a';
const otherStudent = 'alumno-b';
const courseId = course.id;
const lessons = course.modules.flatMap((module) => module.lessons);

function inMemory() {
  const entries = new Map();
  return {
    entries,
    async getItem(key) { return entries.get(key) ?? null; },
    async setItem(key, value) { entries.set(key, value); },
  };
}

function services(backend = inMemory()) {
  const courses = createCoursesService(createAsyncStorageProgressStore(backend));
  const lesson = createLessonService(courses);
  return { backend, courses, shorts: createShortsService({ courses, lesson }) };
}

async function enrolled(backend) {
  const ctx = services(backend);
  await ctx.courses.enrollCourse(studentId, courseId);
  return ctx;
}

test('el catálogo reparte 51 shorts entre las 15 lecciones, de 1 a 6 por lección', () => {
  const all = getAllShorts();
  assert.equal(all.length, 51);
  assert.equal(lessons.length, 15);

  for (const lesson of lessons) {
    const shorts = getShorts(lesson.id);
    assert.ok(shorts.length >= 1 && shorts.length <= 6, `${lesson.id}: ${shorts.length} shorts`);
  }
  assert.equal(lessons.reduce((total, lesson) => total + getShorts(lesson.id).length, 0), 51);

  for (const short of all) {
    assert.equal(typeof short.title, 'string');
    assert.ok(short.title.trim(), `short ${short.id} sin título`);
    assert.equal(typeof short.reason, 'string');
    assert.ok(short.reason.trim(), `short ${short.id} sin reason`);
    assert.equal(typeof short.kind, 'string');
    assert.ok(short.end > short.start, `short ${short.id} sin duración`);
    assert.equal('code' in short, false, `short ${short.id} con código, que el catálogo no tiene`);
  }
});

test('el feed de una lección muestra sus clips en orden, con título y reason y sin código', async () => {
  const { shorts } = await enrolled();
  const feed = await shorts.loadFeed(studentId, { courseId, lessonId: '1.2' });

  assert.equal(feed.scope, 'lesson');
  assert.deepEqual(feed.lesson, { id: '1.2', title: findLesson('1.2').title });
  assert.deepEqual(feed.course, { id: courseId, title: course.title });
  assert.equal(feed.total, 6);
  assert.equal(feed.items.length, 6);
  assert.equal(feed.index, 0);
  assert.equal(feed.shortId, feed.items[0].shortId);

  feed.items.forEach((item, index) => {
    assert.equal(item.index, index);
    assert.equal(item.clipIndex, index + 1);
    assert.equal(item.clipCount, 6);
    assert.equal(item.lessonId, '1.2');
    assert.equal(item.lessonTitle, findLesson('1.2').title);
    assert.equal(item.youtubeId, findLesson('1.2').video.youtubeId);
    assert.equal('code' in item, false);
    assert.ok(item.title && item.reason);
  });

  const first = getShorts('1.2')[0];
  assert.equal(feed.items[0].shortId, first.id);
  assert.equal(feed.items[0].start, first.start);
  assert.equal(feed.items[0].end, first.end);
});

test('el feed del curso recorre los 51 shorts y salta de una lección a la siguiente', async () => {
  const { shorts } = await enrolled();
  const feed = await shorts.loadFeed(studentId, { courseId });

  assert.equal(feed.scope, 'course');
  assert.equal(feed.lesson, null);
  assert.equal(feed.total, 51);
  assert.equal(feed.items[0].lessonId, lessons[0].id);
  assert.equal(feed.items.at(-1).lessonId, lessons.at(-1).id);

  const visited = [];
  let current = feed.items[0];
  while (current) {
    visited.push(current.shortId);
    current = adjacentShort(feed, current.shortId, 1);
  }
  assert.deepEqual(visited, feed.items.map((item) => item.shortId));
  assert.equal(adjacentShort(feed, visited.at(-1), 1), null);
  assert.equal(adjacentShort(feed, visited[0], -1), null);

  const boundary = feed.items.findIndex((item) => item.lessonId !== feed.items[0].lessonId);
  assert.ok(boundary > 0);
  assert.equal(feed.items[boundary - 1].lessonId, lessons[0].id);
  assert.equal(feed.items[boundary].lessonId, lessons[1].id);
  assert.equal(adjacentShort(feed, feed.items[boundary - 1].shortId, 1).shortId, feed.items[boundary].shortId);
});

test('guardar el short en el que va el alumno y reanudar al recargar el feed', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), '480-shorts-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const ctx = services(fileStorage(directory));
  await ctx.courses.enrollCourse(studentId, courseId);
  await ctx.courses.enrollCourse(otherStudent, courseId);
  const { shorts } = ctx;
  const target = getShorts('1.2')[2];
  const saved = await shorts.moveTo(studentId, { courseId, lessonId: '1.2', shortId: target.id });
  assert.equal(saved.shortId, target.id);
  assert.equal(saved.clipIndex, 3);
  assert.equal(saved.title, target.title);

  const reopened = services(fileStorage(directory));
  const feed = await reopened.shorts.loadFeed(studentId, { courseId, lessonId: '1.2' });
  assert.equal(feed.shortId, target.id);
  assert.equal(feed.index, 2);

  const untouched = await reopened.shorts.loadFeed(otherStudent, { courseId, lessonId: '1.2' });
  assert.equal(untouched.index, 0);
  assert.notEqual(untouched.shortId, target.id);
});

test('el feed del curso reanuda en el short guardado de su lección', async () => {
  const { shorts } = await enrolled();
  const target = getShorts('2.1')[1];
  const saved = await shorts.moveTo(studentId, { courseId, shortId: target.id });

  const feed = await shorts.loadFeed(studentId, { courseId });
  assert.equal(feed.shortId, target.id);
  // moveTo devuelve la posición en el feed del curso, la misma que pinta la pantalla.
  assert.equal(saved.index, feed.index);
  assert.ok(saved.index > 1);
  assert.equal(feed.items[feed.index].lessonId, '2.1');
  assert.equal(feed.items[feed.index].clipIndex, 2);
});

test('«Ver en el vídeo» abre el trozo completo y, si se pide, el segundo exacto del clip', async () => {
  const { shorts } = await enrolled();
  const short = getShorts('3.3').find((clip) => clip.start !== getShortSegment(clip).start);
  assert.ok(short, 'hace falta un short que empiece dentro de su tramo');
  const ids = { courseId, lessonId: '3.3' };

  const fullSegment = await shorts.videoFromShort(studentId, ids, short.id);
  assert.deepEqual(fullSegment, {
    courseId, lessonId: '3.3', mode: 'video', positionSeconds: getShortSegment(short).start,
  });

  const exact = await shorts.videoFromShort(studentId, ids, short.id, { fullSegment: false });
  assert.equal(exact.positionSeconds, short.start);
});

test('«Preguntar al tutor» devuelve el destino con la lección y el tramo del short', async () => {
  const { shorts } = await enrolled();
  const short = getShorts('2.3')[0];
  assert.deepEqual(await shorts.askTutor(studentId, { courseId, lessonId: '2.3' }, short.id), {
    screen: 'tutor',
    courseId,
    lessonId: '2.3',
    shortId: short.id,
    segmentId: short.segmentId,
  });
  assert.deepEqual(await shorts.askTutor(studentId, { courseId }, short.id), {
    screen: 'tutor', courseId, lessonId: '2.3', shortId: short.id, segmentId: short.segmentId,
  });
});

test('un short desconocido o de otra lección no entra en el feed', async () => {
  const { shorts } = await enrolled();
  const otherLessonShort = getShorts('2.3')[0];
  const expected = { name: 'ShortsError', code: 'SHORT_NOT_FOUND', message: 'El short no está disponible en esta lección.' };

  await assert.rejects(shorts.loadFeed(studentId, { courseId, lessonId: '9.9' }), {
    name: 'CoursesError', code: 'LESSON_NOT_FOUND',
  });
  await assert.rejects(shorts.moveTo(studentId, { courseId, lessonId: '1.2', shortId: otherLessonShort.id }), expected);
  await assert.rejects(shorts.moveTo(studentId, { courseId, shortId: 'no-existe' }), expected);
  await assert.rejects(shorts.videoFromShort(studentId, { courseId, lessonId: '1.2' }, 'no-existe'), expected);
  await assert.rejects(shorts.askTutor(studentId, { courseId, lessonId: '1.2' }, 'no-existe'), expected);

  const feed = await shorts.loadFeed(studentId, { courseId, lessonId: '2.3' });
  assert.throws(() => adjacentShort(feed, 'no-existe', 1), expected);
  assert.throws(() => adjacentShort(feed, feed.items[0].shortId, 2), {
    name: 'ShortsError', code: 'INVALID_STEP', message: 'El paso del feed solo admite avanzar (1) o retroceder (-1).',
  });
});

test('sin inscripción la lección no abre y guardar el short pide empezar el curso', async () => {
  const { shorts } = services();
  const short = getShorts('1.2')[0];
  const notEnrolled = { name: 'CoursesError', code: 'NOT_ENROLLED', message: 'Empieza el curso antes de guardar tu progreso.' };

  await assert.rejects(shorts.loadFeed(studentId, { courseId, lessonId: '1.2' }), notEnrolled);
  await assert.rejects(shorts.moveTo(studentId, { courseId, shortId: short.id }), notEnrolled);
  await assert.rejects(shorts.loadFeed('  ', { courseId, lessonId: '1.2' }), {
    name: 'CoursesError', code: 'INVALID_STUDENT', message: 'No se ha podido identificar al alumno.',
  });
  await assert.rejects(shorts.loadFeed(studentId, { courseId: 'otro-curso' }), {
    name: 'CoursesError', code: 'COURSE_NOT_FOUND', message: 'No se ha encontrado el curso.',
  });

  // El feed del curso es de solo lectura: se puede recorrer sin inscripción.
  const feed = await shorts.loadFeed(studentId, { courseId });
  assert.equal(feed.total, 51);
  await assert.rejects(shorts.moveTo(studentId, { courseId, shortId: short.id }), notEnrolled);
});
