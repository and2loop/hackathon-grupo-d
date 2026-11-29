import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAsyncStorageProgressStore, createCoursesService } from '../../src/cursos/index.js';
import { course } from '../../src/data/catalog.js';
import { createHomeService } from '../../src/inicio/index.js';
import { fileStorage } from '../cursos/file-storage.mjs';

const directory = await mkdtemp(join(tmpdir(), '480-inicio-demo-'));
const openCourses = () => createCoursesService(createAsyncStorageProgressStore(fileStorage(directory)));
const studentId = 'alumno-demo';

try {
  const courses = openCourses();
  const home = createHomeService(courses);
  const initial = await home.getHome(studentId);
  const [{ courseId }] = initial.discovery.explore;
  console.log('Alumno nuevo', initial);

  const target = await home.startCourse(studentId, courseId);
  console.log('Empezar abre Lección', target);
  await courses.saveLessonPosition(studentId, courseId, target.lessonId, { mode: 'video', positionSeconds: 42 });

  const reopened = openCourses();
  const reopenedHome = createHomeService(reopened);
  console.log('Al volver a Inicio', (await reopenedHome.getHome(studentId)).continuation);
  console.log('Continuar abre Lección', await reopenedHome.continueCourse(studentId, courseId));

  for (const module of course.modules) {
    for (const lesson of module.lessons) await reopened.completeLesson(studentId, courseId, lesson.id);
  }
  console.log('Curso terminado', await reopenedHome.getHome(studentId));
  console.log('Destino al tocar una tarjeta anterior', await reopenedHome.continueCourse(studentId, courseId));
} finally {
  await rm(directory, { recursive: true, force: true });
}
