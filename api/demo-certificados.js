import { createCoursesService } from '../src/cursos/index.js';
import { course, getTestSlots } from '../src/data/catalog.js';
import { createLessonService } from '../src/leccion/index.js';
import { createStudentStorage } from './almacenamiento.js';
import { enTransaccion } from './base-de-datos.js';
import { createAccountsService } from './cuentas.js';
import { createAttemptsService } from './intentos.js';

export const EMPRESA_DEMO = {
  id: 'empresa-demo',
  nombre: 'Empresa de prueba',
};

const leccionesCurso = course.modules.flatMap((modulo) => modulo.lessons);
export const ultimaLeccionDemo = leccionesCurso.at(-1).id;

async function prepararProgresoCasiCompleto() {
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
  const studentId = 'preparacion-demo-certificado';
  const courseId = course.id;

  await courses.enrollCourse(studentId, courseId);
  for (const { id: lessonId, video } of leccionesCurso.slice(0, -1)) {
    const ids = { courseId, lessonId };
    if (getTestSlots(lessonId).length > 0) {
      await lesson.confirmAndContinue(studentId, ids, 'test_passed');
    } else {
      await lesson.savePosition(studentId, { ...ids, mode: 'video', positionSeconds: video.duration });
      await lesson.confirmAndContinue(studentId, ids, 'video_finished');
    }
  }
  await lesson.savePosition(studentId, {
    courseId, lessonId: ultimaLeccionDemo, mode: 'video', positionSeconds: 0,
  });
  return progreso;
}

/**
 * Prepara en SQLite el escenario de demo de certificados:
 * - Empresa ficticia (`empresa-demo`).
 * - Cuenta de alumno con 14/15 lecciones confirmadas y 13/14 tests aprobados (a falta solo de la última lección),
 *   vinculada a la empresa y con nombre y apellidos acreditados.
 * - Cuenta de administrador autorizada de esa empresa para usar `/empresa/verificar`.
 *
 * Es idempotente: repetirla valida credenciales y conserva el avance posterior.
 *
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{alumno: import('./cuentas.js').Registro, admin: import('./cuentas.js').Registro,
 *   empresa?: {id: string, nombre: string}}} datos
 */
export async function prepararDemoCertificados(db, { alumno, admin, empresa = EMPRESA_DEMO }) {
  const accounts = createAccountsService(db);
  const storage = createStudentStorage(db);
  const attempts = createAttemptsService(db);

  const buscarDemo = db.prepare('SELECT student_id FROM cuentas_demo_certificados WHERE tipo = ?');
  const marcarDemo = db.prepare('INSERT INTO cuentas_demo_certificados (tipo, student_id) VALUES (?, ?)');
  const asegurarEmpresa = db.prepare('INSERT OR IGNORE INTO empresas (id, nombre) VALUES (?, ?)');
  const vincularEmpleado = db.prepare('INSERT OR IGNORE INTO empleados_empresa (student_id, empresa_id) VALUES (?, ?)');
  const vincularAdmin = db.prepare('INSERT OR IGNORE INTO administradores_empresa (student_id, empresa_id) VALUES (?, ?)');

  const progreso = buscarDemo.get('certificado') ? null : await prepararProgresoCasiCompleto();

  enTransaccion(db, () => {
    asegurarEmpresa.run(empresa.id, empresa.nombre);
  });

  /** @param {'certificado'|'admin'} tipo @param {import('./cuentas.js').Registro} cuenta */
  async function prepararCuenta(tipo, cuenta) {
    let existente = buscarDemo.get(tipo);
    if (!existente) {
      try {
        await accounts.createAccount(cuenta, (studentId) => {
          marcarDemo.run(tipo, studentId);
          asegurarEmpresa.run(empresa.id, empresa.nombre);
          if (tipo === 'certificado') {
            storage.writeProgress(studentId, course.id, progreso);
            for (const { id: lessonId } of leccionesCurso.slice(0, -1)) {
              const slots = getTestSlots(lessonId);
              if (slots.length === 0) continue;
              const answers = slots.map(([pregunta]) => ({
                questionId: pregunta.id,
                chosen: pregunta.correct,
              }));
              attempts.saveAttempt(studentId, {
                kind: 'lesson',
                lessonId,
                entry: 'after_video',
                answers,
              });
            }
            vincularEmpleado.run(studentId, empresa.id);
          } else {
            vincularAdmin.run(studentId, empresa.id);
          }
        });
        return 'creada';
      } catch (error) {
        existente = buscarDemo.get(tipo);
        if (!existente) throw error;
      }
    }

    const sesion = await accounts.verifyCredentials(cuenta);
    if (sesion.studentId !== existente.student_id) {
      throw new Error('Las credenciales corresponden a otra cuenta.');
    }
    enTransaccion(db, () => {
      asegurarEmpresa.run(empresa.id, empresa.nombre);
      if (tipo === 'certificado') vincularEmpleado.run(sesion.studentId, empresa.id);
      else vincularAdmin.run(sesion.studentId, empresa.id);
    });
    return 'existente';
  }

  return {
    empresa: empresa.id,
    ultimaLeccion: ultimaLeccionDemo,
    alumno: await prepararCuenta('certificado', alumno),
    admin: await prepararCuenta('admin', admin),
  };
}
