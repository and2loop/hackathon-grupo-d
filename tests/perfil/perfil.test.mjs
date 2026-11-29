import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CoursesError, createAsyncStorageProgressStore, createCoursesService, createHttpProgressStore } from '../../src/cursos/index.js';
import { findLesson } from '../../src/data/catalog.js';
import { createHomeService } from '../../src/inicio/index.js';
import { createLessonService } from '../../src/leccion/index.js';
import { createAsyncStorageProfileStore, createHttpProfileStore, createProfileService, ProfileError } from '../../src/perfil/index.js';
import { fileStorage } from '../cursos/file-storage.mjs';

const studentId = 'alumno-a';
const otherStudent = 'alumno-b';
const courseId = 'java-desde-0';
const firstLesson = { courseId, lessonId: '1.1' };
const videoAt42 = { ...firstLesson, mode: 'video', positionSeconds: 42 };
const profileError = (code) => (error) => error instanceof ProfileError && error.code === code;
const coursesError = (code) => (error) => error instanceof CoursesError && error.code === code;

// Con banco de preguntas, una lección solo se completa aprobando su test; sin banco (1.1), viendo el vídeo.
const confirmation = (lessonId) => (findLesson(lessonId).questions.length > 0 ? 'test_passed' : 'video_finished');

function memoryStorage() {
  const entries = new Map();
  return {
    async getItem(key) { return entries.get(key) ?? null; },
    async setItem(key, value) { entries.set(key, value); },
    async removeItem(key) { entries.delete(key); },
  };
}

function services(backend = memoryStorage(), providers = {}) {
  const courses = createCoursesService(createAsyncStorageProgressStore(backend));
  const profileStore = createAsyncStorageProfileStore(backend);
  return {
    courses, profile: createProfileService({ courses, profileStore, ...providers }),
    home: createHomeService(courses), lesson: createLessonService(courses),
  };
}

async function temporaryDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), '480-perfil-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('Privacidad describe los almacenes de Cursos y Perfil del montaje activo', async () => {
  const enviar = async () => assert.fail('El aviso de privacidad se resuelve sin consultar la API.');
  const remoto = createProfileService({
    courses: createCoursesService(createHttpProgressStore(enviar)),
    profileStore: createHttpProfileStore(enviar),
  });
  const local = services().profile;
  for (const [profile, storage, recipient] of [
    [remoto, /SQLite de la API de 480 Academy/, 'API de 480 Academy'],
    [local, /AsyncStorage/, 'Aplicación en este dispositivo'],
  ]) {
    const { data, deletionScopes } = await profile.getPrivacy(studentId);
    for (const id of ['profile', 'courses']) {
      const row = data.find((item) => item.id === id);
      assert.match(row.storage, storage);
      assert.deepEqual(row.recipients, [recipient]);
    }
    const { description } = deletionScopes.find(({ id }) => id === 'profile');
    assert.match(description, /nombre visible local y la preferencia de avisos/);
    assert.match(description, storage);
  }
});

test('abrir y refrescar el perfil de un alumno nuevo consulta Cursos una vez y no escribe', async (t) => {
  const backend = memoryStorage();
  const writes = t.mock.method(backend, 'setItem');
  const { courses, profile } = services(backend);
  const courseReads = t.mock.method(courses, 'listMyCourses');

  const summary = await profile.getProfile(studentId);
  assert.deepEqual(await profile.getProfile(studentId), summary);
  assert.equal(courseReads.mock.callCount(), 2);
  assert.deepEqual(courseReads.mock.calls.map(({ arguments: args }) => args), [[studentId], [studentId]]);
  assert.deepEqual(summary, {
    identity: { studentId, displayName: 'Alumno', initials: 'A', source: 'default' },
    summary: {
      courses: 0,
      completedLessons: 0,
      accuracy: {
        status: 'unavailable', correctAnswers: null, evaluatedAnswers: null, percentage: null,
        message: 'Resultados aún no disponibles.',
      },
    },
    sections: [
      { id: 'certificates', title: 'Certificados', available: false },
      { id: 'privacy', title: 'Mis datos y privacidad', subtitle: 'Qué recibe el tutor y cómo borrarlo', available: true },
      { id: 'notifications', title: 'Notificaciones', available: true },
      { id: 'account', title: 'Ajustes de la cuenta', available: true },
    ],
  });
  assert.deepEqual(await profile.getCertificates(studentId), {
    status: 'unavailable', items: [], message: 'Aún no hay certificados disponibles.',
  });
  assert.deepEqual(await courses.listMyCourses(studentId), { active: [], completed: [] });
  assert.equal(writes.mock.callCount(), 0);
});

test('Inicio y Lección comparten las métricas de Perfil al guardar, confirmar, reabrir y terminar Java', async (t) => {
  const directory = await temporaryDirectory(t);
  const { home, lesson, profile } = services(fileStorage(directory));
  const target = await home.startCourse(studentId, courseId);
  assert.deepEqual(target, { ...firstLesson, mode: 'video', positionSeconds: 0 });
  const before = (await profile.getProfile(studentId)).summary;
  assert.equal(before.courses, 1);
  assert.equal(before.completedLessons, 0);
  await lesson.savePosition(studentId, videoAt42);
  await lesson.savePosition(studentId, { ...firstLesson, mode: 'shorts', segmentId: '1.1.2-a-s' });
  assert.deepEqual((await profile.getProfile(studentId)).summary, before);

  const ended = await lesson.finishVideo(studentId, firstLesson);
  assert.equal(ended.canConfirm, true);
  assert.deepEqual((await profile.getProfile(studentId)).summary, before);
  const confirmed = await lesson.confirmAndContinue(studentId, firstLesson, 'video_finished');
  assert.deepEqual(await lesson.confirmAndContinue(studentId, firstLesson, 'video_finished'), confirmed);
  assert.equal((await profile.getProfile(studentId)).summary.completedLessons, 1);

  const reopened = services(fileStorage(directory));
  assert.equal((await reopened.profile.getProfile(studentId)).summary.completedLessons, 1);
  let next = confirmed.nextTarget;
  for (let completed = 2; completed <= 15; completed++) {
    assert.ok(next);
    await reopened.lesson.finishVideo(studentId, next);
    ({ nextTarget: next } = await reopened.lesson.confirmAndContinue(studentId, next, confirmation(next.lessonId)));
  }
  assert.equal(next, null);
  const { active, completed } = await reopened.courses.listMyCourses(studentId);
  assert.equal(active.length, 0);
  assert.equal(completed[0].courseId, courseId);
  assert.deepEqual((await reopened.profile.getProfile(studentId)).summary, {
    courses: 1, completedLessons: 15, accuracy: before.accuracy,
  });
  assert.deepEqual((await reopened.profile.getCertificates(studentId)).items, []);
});

test('Perfil cuenta cada ID de curso una sola vez y suma cursos activos y terminados', async (t) => {
  const { courses, profile } = services();
  const read = t.mock.method(courses, 'listMyCourses', async () => ({
    active: [{ courseId, completedLessons: 4 }, { courseId: 'otro-curso', completedLessons: 2 }],
    completed: [{ courseId, completedLessons: 15 }],
  }));
  const { summary } = await profile.getProfile(studentId);
  assert.equal(read.mock.callCount(), 1);
  assert.equal(summary.courses, 2);
  assert.equal(summary.completedLessons, 17);
});

test('aciertos pondera las respuestas, excluye intentos ajenos o pendientes y cuenta IDs una vez', async () => {
  const first = { id: 'intento-1', studentId, status: 'finalized', correctAnswers: 1, evaluatedAnswers: 1 };
  const second = { ...first, id: 'intento-2', evaluatedAnswers: 3 };
  const attempts = [
    first, second, { ...first },
    { ...first, id: 'pendiente', status: 'in_progress', correctAnswers: 10, evaluatedAnswers: 10 },
    { ...first, studentId: otherStudent, correctAnswers: 0, evaluatedAnswers: 3 },
  ];
  const { profile } = services(undefined, { assessments: { async listAttempts() { return attempts; } } });

  assert.deepEqual((await profile.getProfile(studentId)).summary.accuracy, {
    status: 'available', correctAnswers: 2, evaluatedAnswers: 4, percentage: 50, message: null,
  });
  assert.deepEqual((await profile.getProfile(otherStudent)).summary.accuracy, {
    status: 'available', correctAnswers: 0, evaluatedAnswers: 3, percentage: 0, message: null,
  });
  attempts.push({ ...first, id: 'intento-3', studentId: 'alumno-c', correctAnswers: 29, evaluatedAnswers: 200 });
  assert.equal((await profile.getProfile('alumno-c')).summary.accuracy.percentage, 15);
});

test('resultados y certificados distinguen fallo recuperable, vacío y datos disponibles', async (t) => {
  let fail = true;
  const assessments = {
    async listAttempts() {
      if (fail) throw new Error('Fallo interno de prueba');
      return [];
    },
  };
  const certificates = {
    async listIssuedCertificates() {
      if (fail) throw new Error('Fallo interno de prueba');
      return [{ id: 'certificado-1', studentId, title: 'Certificado de prueba', issuedAt: '2026-11-28', private: true }];
    },
  };
  const issued = t.mock.method(certificates, 'listIssuedCertificates');
  const { profile } = services(undefined, { assessments, certificates });
  const { summary, sections } = await profile.getProfile(studentId);
  assert.equal(summary.accuracy.status, 'error');
  assert.equal(summary.accuracy.code, 'ASSESSMENTS_ERROR');
  assert.equal(summary.accuracy.percentage, null);
  assert.match(summary.accuracy.message, /Inténtalo de nuevo/);
  assert.equal(sections[0].available, true);
  assert.equal(issued.mock.callCount(), 0);
  assert.deepEqual(await profile.getCertificates(studentId), {
    status: 'error', items: [], code: 'CERTIFICATES_ERROR', message: 'No se han podido consultar los certificados. Inténtalo de nuevo.',
  });

  fail = false;
  assert.deepEqual((await profile.getProfile(studentId)).summary.accuracy, {
    status: 'empty', correctAnswers: 0, evaluatedAnswers: 0, percentage: null, message: 'Sin respuestas.',
  });
  assert.deepEqual(await profile.getCertificates(studentId), {
    status: 'available', items: [{ id: 'certificado-1', title: 'Certificado de prueba', issuedAt: '2026-11-28' }], message: null,
  });
  assert.deepEqual(await profile.getCertificates(otherStudent), {
    status: 'empty', items: [], message: 'Aún no hay certificados disponibles.',
  });
});

test('un intento finalizado sin respuestas deja el porcentaje vacío y los totales inválidos se tratan como error', async () => {
  const attempt = { id: 'sin-respuestas', studentId, status: 'finalized', correctAnswers: 0, evaluatedAnswers: 0 };
  const { profile } = services(undefined, { assessments: { async listAttempts() { return [attempt]; } } });
  assert.equal((await profile.getProfile(studentId)).summary.accuracy.status, 'empty');
  attempt.correctAnswers = 1;
  const { accuracy } = (await profile.getProfile(studentId)).summary;
  assert.equal(accuracy.status, 'error');
  assert.equal(accuracy.correctAnswers, null);
});

test('los ajustes concurrentes sobreviven a la reapertura y su borrado preserva los marcadores y al otro alumno', async (t) => {
  const directory = await temporaryDirectory(t);
  const backend = fileStorage(directory);
  const { courses, home, lesson, profile } = services(backend);
  const secondProfile = createProfileService({ courses, profileStore: createAsyncStorageProfileStore(backend) });
  await home.startCourse(studentId, courseId);
  const secondLesson = { courseId, lessonId: '1.2' };
  await lesson.finishVideo(studentId, secondLesson);
  await lesson.confirmAndContinue(studentId, secondLesson, confirmation('1.2'));
  await lesson.savePosition(studentId, videoAt42);
  await home.startCourse(otherStudent, courseId);
  await lesson.savePosition(otherStudent, { ...videoAt42, positionSeconds: 9 });

  await Promise.all([
    profile.setDisplayName(studentId, '  Álex de la Peña  '),
    secondProfile.setNotifications(studentId, true),
    profile.setDisplayName(otherStudent, 'Álex de la Peña'),
  ]);
  const reopened = services(fileStorage(directory));
  const identity = { studentId, displayName: 'Álex de la Peña', initials: 'ÁP', source: 'local' };
  assert.deepEqual((await reopened.profile.getAccountSettings(studentId)).identity, identity);
  assert.deepEqual((await reopened.profile.getProfile(otherStudent)).identity, { ...identity, studentId: otherStudent });
  assert.deepEqual(await reopened.profile.getNotifications(studentId), {
    enabled: true, delivery: { status: 'unavailable', message: 'La entrega de avisos desde la app aún no está disponible.' },
  });
  assert.equal((await reopened.profile.getNotifications(otherStudent)).enabled, false);

  const privacy = await reopened.profile.getPrivacy(studentId);
  assert.deepEqual(privacy.deletionScopes.map(({ id, available }) => ({ id, available })), [
    { id: 'profile', available: true }, { id: 'tutor', available: false },
  ]);
  assert.match(privacy.deletionScopes[0].description, /nombre visible local y la preferencia de avisos/);
  assert.match(privacy.preserved, /marcadores/);
  assert.equal(privacy.ai.tutorActive, false);
  assert.match(privacy.ai.segmenter, /únicamente material docente/);
  assert.deepEqual(privacy.data.map(({ id, status }) => [id, status]), [
    ['identity', 'unavailable'], ['profile', 'active'], ['courses', 'active'],
    ['assessments', 'unavailable'], ['tutor', 'unavailable'], ['certificates', 'unavailable'],
  ]);
  const firstDeletion = await reopened.profile.deletePrivacyData(studentId, ['profile']);
  assert.deepEqual(firstDeletion, {
    status: 'success',
    results: [{ scope: 'profile', status: 'deleted', message: 'Se han borrado los ajustes de Perfil.' }],
  });
  const removed = services(fileStorage(directory));
  const secondDeletion = await removed.profile.deletePrivacyData(studentId, ['profile']);
  assert.equal(secondDeletion.status, 'success');
  assert.equal(secondDeletion.results[0].status, 'empty');
  assert.equal((await removed.profile.deletePrivacyData(studentId, ['tutor'])).status, 'unavailable');
  assert.equal((await removed.profile.getNotifications(studentId)).enabled, false);
  const { identity: afterDeletion, summary } = await removed.profile.getProfile(studentId);
  assert.deepEqual(afterDeletion, {
    studentId, displayName: 'Alumno', initials: 'A', source: 'default',
  });
  assert.equal(summary.courses, 1);
  assert.equal(summary.completedLessons, 1);
  assert.deepEqual((await removed.profile.getProfile(otherStudent)).identity, { ...identity, studentId: otherStudent });
  assert.deepEqual(await removed.home.continueCourse(studentId, courseId), videoAt42);
  assert.deepEqual(await removed.home.continueCourse(otherStudent, courseId), { ...videoAt42, positionSeconds: 9 });
});

test('borrar los ajustes respeta el orden de las ediciones y restablecer el nombre conserva los avisos', async () => {
  const { profile } = services();
  const [, deletion] = await Promise.all([
    profile.setDisplayName(studentId, 'Nombre anterior'),
    profile.deletePrivacyData(studentId, ['profile']),
    profile.setNotifications(studentId, true),
  ]);
  assert.equal(deletion.results[0].status, 'deleted');
  assert.equal((await profile.getAccountSettings(studentId)).identity.displayName, 'Alumno');
  assert.equal((await profile.getNotifications(studentId)).enabled, true);

  await profile.setDisplayName(studentId, 'Lucía');
  assert.equal((await profile.getAccountSettings(studentId)).identity.initials, 'L');
  assert.deepEqual(await profile.resetDisplayName(studentId), {
    studentId, displayName: 'Alumno', initials: 'A', source: 'default',
  });
  assert.equal((await profile.getNotifications(studentId)).enabled, true);
});

test('la identidad de sesión prevalece sobre el nombre local y solo expone los datos autorizados', async () => {
  const backend = memoryStorage();
  await services(backend).profile.setDisplayName(studentId, 'Nombre local');
  let account = { studentId, displayName: ' Iñés del Río ', joinedAt: '2026-09-02', email: 'privado@example.test' };
  const identity = { async getIdentity() { return account; } };
  const { profile } = services(backend, { identity });
  const visible = { studentId, displayName: 'Iñés del Río', initials: 'IR', source: 'session', joinedAt: '2026-09-02' };
  assert.deepEqual((await profile.getProfile(studentId)).identity, visible);
  const settings = await profile.getAccountSettings(studentId);
  assert.deepEqual(settings.identity, visible);
  assert.equal(settings.canEditDisplayName, false);
  await assert.rejects(profile.setDisplayName(studentId, 'Nombre nuevo'), profileError('DISPLAY_NAME_READ_ONLY'));
  await assert.rejects(profile.resetDisplayName(studentId), profileError('DISPLAY_NAME_READ_ONLY'));
  assert.equal((await profile.deletePrivacyData(studentId, ['profile'])).results[0].status, 'deleted');
  assert.deepEqual((await profile.getProfile(studentId)).identity, visible);
  account = { ...account, joinedAt: null };
  assert.equal(Object.hasOwn((await profile.getProfile(studentId)).identity, 'joinedAt'), false);
  await assert.rejects(profile.getProfile(otherStudent), profileError('IDENTITY_ERROR'));
  account = null;
  await assert.rejects(profile.getProfile(studentId), profileError('IDENTITY_ERROR'));
  account = { studentId, displayName: 'Nombre recuperado' };
  assert.equal((await profile.getProfile(studentId)).identity.displayName, 'Nombre recuperado');
});

test('el borrado con Tutor informa del resultado parcial y permite reintentar solo el historial', async (t) => {
  let fail = true;
  const histories = new Set([studentId, otherStudent]);
  const tutor = {
    privacy: { storage: 'Servidor propio del centro.', recipients: ['Tutor local'] },
    async deleteHistory(owner) {
      if (fail) throw new Error('Fallo interno de prueba');
      return histories.delete(owner) ? 'deleted' : 'empty';
    },
  };
  const deletes = t.mock.method(tutor, 'deleteHistory');
  const { profile } = services(undefined, { tutor });
  await profile.setDisplayName(studentId, 'Nombre de prueba');
  const privacy = await profile.getPrivacy(studentId);
  assert.equal(privacy.ai.tutorActive, true);
  assert.equal(privacy.deletionScopes[1].available, true);
  assert.deepEqual(privacy.data.find(({ id }) => id === 'tutor').recipients, ['Tutor local']);
  assert.equal(deletes.mock.callCount(), 0);

  const first = await profile.deletePrivacyData(studentId, ['profile', 'tutor', 'tutor']);
  assert.equal(first.status, 'partial');
  assert.equal(first.results[0].status, 'deleted');
  assert.equal(first.results[1].status, 'error');
  assert.equal(first.results[1].code, 'TUTOR_DELETE_ERROR');
  assert.equal(deletes.mock.callCount(), 1);
  assert.equal(histories.has(studentId), true);
  assert.equal((await profile.getAccountSettings(studentId)).identity.displayName, 'Alumno');

  fail = false;
  const retry = await profile.deletePrivacyData(studentId, ['tutor']);
  assert.equal(retry.status, 'success');
  assert.equal(retry.results[0].status, 'deleted');
  assert.deepEqual([...histories], [otherStudent]);
  assert.equal((await profile.deletePrivacyData(studentId, ['tutor'])).results[0].status, 'empty');
  assert.deepEqual(deletes.mock.calls.map(({ arguments: args }) => args), [[studentId], [studentId], [studentId]]);
  assert.equal((await services(undefined, { tutor: {} }).profile.getPrivacy(studentId)).deletionScopes[1].available, false);
});

test('identificador y ajustes inválidos se rechazan antes de leer o escribir', async (t) => {
  const backend = memoryStorage();
  const reads = t.mock.method(backend, 'getItem');
  const writes = t.mock.method(backend, 'setItem');
  const { profile } = services(backend);
  for (const [method, ...args] of [
    ['getProfile'], ['getCertificates'], ['getPrivacy'], ['deletePrivacyData', ['profile']],
    ['getNotifications'], ['setNotifications', true], ['getAccountSettings'], ['setDisplayName', 'Nombre'], ['resetDisplayName'],
  ]) {
    await assert.rejects(profile[method]('  ', ...args), coursesError('INVALID_STUDENT'));
  }
  await assert.rejects(profile.setDisplayName(studentId, '  '), profileError('INVALID_DISPLAY_NAME'));
  await assert.rejects(profile.setDisplayName(studentId, 123), profileError('INVALID_DISPLAY_NAME'));
  await assert.rejects(profile.setNotifications(studentId, 'true'), profileError('INVALID_NOTIFICATION_PREFERENCE'));
  await assert.rejects(profile.deletePrivacyData(studentId, ['profile', 'other']), profileError('INVALID_DELETE_SCOPE'));
  await assert.rejects(profile.deletePrivacyData(studentId, []), profileError('INVALID_DELETE_SCOPE'));
  assert.equal(reads.mock.callCount(), 0);
  assert.equal(writes.mock.callCount(), 0);
});

test('fallos de lectura, escritura y borrado conservan los datos y permiten reintentar', async (t) => {
  const backend = memoryStorage();
  const { courses, profile } = services(backend);
  await profile.setDisplayName(studentId, 'Nombre guardado');
  const writes = t.mock.method(backend, 'setItem');
  const read = t.mock.method(backend, 'getItem', async () => { throw new Error('Fallo interno'); });
  await assert.rejects(profile.getNotifications(studentId), profileError('STORAGE_ERROR'));
  await assert.rejects(profile.setNotifications(studentId, true), profileError('STORAGE_ERROR'));
  assert.equal(writes.mock.callCount(), 0);
  read.mock.restore();

  const readCourses = t.mock.method(courses, 'listMyCourses', async () => { throw new CoursesError('STORAGE_ERROR'); });
  await assert.rejects(profile.getProfile(studentId), coursesError('STORAGE_ERROR'));
  readCourses.mock.restore();
  writes.mock.mockImplementationOnce(async () => { throw new Error('Fallo interno'); });
  await assert.rejects(profile.setDisplayName(studentId, 'Nombre no guardado'), profileError('STORAGE_ERROR'));
  assert.equal((await profile.getAccountSettings(studentId)).identity.displayName, 'Nombre guardado');
  assert.equal((await profile.setNotifications(studentId, true)).enabled, true);

  const removes = t.mock.method(backend, 'removeItem');
  removes.mock.mockImplementationOnce(async () => { throw new Error('Fallo interno'); });
  const failure = await profile.deletePrivacyData(studentId, ['profile']);
  assert.equal(failure.status, 'error');
  assert.equal(failure.results[0].code, 'STORAGE_ERROR');
  assert.equal((await profile.getNotifications(studentId)).enabled, true);
  assert.equal((await profile.deletePrivacyData(studentId, ['profile'])).results[0].status, 'deleted');
  assert.equal((await profile.getNotifications(studentId)).enabled, false);
});
