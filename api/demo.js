import { createCoursesService } from '../src/cursos/index.js';
import { course, getTestSlots } from '../src/data/catalog.js';
import { createLessonService } from '../src/leccion/index.js';
import { createStudentStorage } from './almacenamiento.js';
import { createAccountsService } from './cuentas.js';
import { createAttemptsService } from './intentos.js';

const leccionPendiente = '3.2';
const segundo = 96;

async function prepararProgreso() {
  /** @type {import('../src/cursos/storage.js').CourseProgress|null} */
  let progreso = null;
  const courses = createCoursesService({
    async read() { return progreso; },
    async update(studentId, courseId, change) {
      progreso = change(progreso);
      return progreso;
    },
  });
  const lesson = createLessonService(courses);
  const studentId = 'preparacion-demo';
  const courseId = course.id;
  const lecciones = course.modules.flatMap((module) => module.lessons);
  const indice = lecciones.findIndex(({ id }) => id === leccionPendiente);
  await courses.enrollCourse(studentId, courseId);
  for (const { id: lessonId, video } of lecciones.slice(0, indice)) {
    const ids = { courseId, lessonId };
    if (getTestSlots(lessonId).length > 0) {
      await lesson.confirmAndContinue(studentId, ids, 'test_passed');
    } else {
      await lesson.savePosition(studentId, { ...ids, mode: 'video', positionSeconds: video.duration });
      await lesson.confirmAndContinue(studentId, ids, 'video_finished');
    }
  }
  await lesson.savePosition(studentId, {
    courseId, lessonId: leccionPendiente, mode: 'video', positionSeconds: segundo,
  });
  return progreso;
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{avance: import('./cuentas.js').Registro, nueva: import('./cuentas.js').Registro}} credenciales
 */
export async function prepararCuentasDemo(db, { avance, nueva }) {
  const accounts = createAccountsService(db);
  const storage = createStudentStorage(db);
  const attempts = createAttemptsService(db);
  const buscar = db.prepare('SELECT student_id FROM cuentas_demo WHERE tipo = ?');
  const marcar = db.prepare('INSERT INTO cuentas_demo (tipo, student_id) VALUES (?, ?)');
  const progreso = buscar.get('avance') ? null : await prepararProgreso();

  /** @param {'avance'|'nueva'} tipo @param {import('./cuentas.js').Registro} cuenta */
  async function preparar(tipo, cuenta) {
    let existente = buscar.get(tipo);
    if (!existente) {
      try {
        await accounts.createAccount(cuenta, (studentId) => {
          marcar.run(tipo, studentId);
          if (tipo === 'avance') {
            storage.writeProgress(studentId, course.id, progreso);
            const answers = getTestSlots(leccionPendiente).map(([pregunta], indice) => ({
              questionId: pregunta.id,
              chosen: indice < 3 ? (pregunta.correct + 1) % pregunta.options.length : pregunta.correct,
            }));
            attempts.saveAttempt(studentId, {
              kind: 'lesson', lessonId: leccionPendiente, entry: 'before_video', answers,
            });
          }
        });
        return 'creada';
      } catch (error) {
        existente = buscar.get(tipo);
        if (!existente) throw error;
      }
    }

    const sesion = await accounts.verifyCredentials(cuenta);
    if (sesion.studentId !== existente.student_id) {
      throw new Error('Las credenciales corresponden a otra cuenta.');
    }
    return 'existente';
  }

  return { avance: await preparar('avance', avance), nueva: await preparar('nueva', nueva) };
}
