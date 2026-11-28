import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { fileStorage } from './file-storage.mjs';

const directory = await mkdtemp(join(tmpdir(), '480-cursos-demo-'));
const studentId = 'alumno-demo';
const courseId = 'java-desde-0';
const openCourses = () => createCoursesService(createAsyncStorageProgressStore(fileStorage(directory)));

try {
  let courses = openCourses();
  await courses.enrollCourse(studentId, courseId);
  const { active } = await courses.listMyCourses(studentId);
  const lessonId = (await courses.getResumeTarget(studentId, courseId, 'video')).lessonId;
  console.log(active[0].progressLabel);

  await courses.saveLessonPosition(studentId, courseId, lessonId, { mode: 'video', positionSeconds: 42 });
  courses = openCourses();
  const resumed = await courses.getResumeTarget(studentId, courseId, 'video');
  assert.equal(resumed.positionSeconds, 42);
  console.log(`Lección ${resumed.lessonId} · segundo ${resumed.positionSeconds}`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
