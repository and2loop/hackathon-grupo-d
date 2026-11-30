import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { course, getTestSlots } from '../../src/data/catalog.js';
import { conServidor, crearCliente } from '../cuentas/servidor.mjs';

const ejecutar = promisify(execFile);
const comando = fileURLToPath(new URL('../../api/preparar-certificados-demo.mjs', import.meta.url));
const claveCertificados = '11'.repeat(32);
const alumno = { usuario: 'demo-cert-alumno', contraseña: 'clave alumno demo 480' };
const admin = { usuario: 'demo-cert-admin', contraseña: 'clave admin demo 480' };

function preparar(ruta) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return ejecutar(process.execPath, [comando], {
    env: {
      ...env,
      API_DATABASE: ruta,
      DEMO_CERT_USER: alumno.usuario,
      DEMO_CERT_PASSWORD: alumno.contraseña,
      DEMO_ADMIN_USER: admin.usuario,
      DEMO_ADMIN_PASSWORD: admin.contraseña,
    },
  });
}

test('prepara empresa, alumno a una lección de terminar y admin; al completar emite y verifica el certificado', async (t) => {
  const api = await conServidor(t, { claveCertificados });
  const { request, ruta } = api;

  await preparar(ruta);
  // Idempotencia al repetir el script
  await preparar(ruta);
  assert.equal(api.db.prepare('SELECT COUNT(*) AS n FROM cuentas_demo_certificados').get().n, 2);
  assert.equal(api.db.prepare('SELECT COUNT(*) AS n FROM empresas WHERE id = ?').get('empresa-demo').n, 1);

  const loginAlumno = await request('POST', '/login', { body: alumno });
  assert.equal(loginAlumno.status, 200);
  const { studentId } = loginAlumno.body;
  const cliente = crearCliente(request, loginAlumno.body);

  const cursos = await cliente.courses.listMyCourses(studentId);
  assert.equal(cursos.active.length, 1);
  assert.equal(cursos.active[0].completedLessons, 14);
  assert.equal(cursos.active[0].totalLessons, 15);

  const ultima = course.modules.flatMap((m) => m.lessons).at(-1);
  // Sin la última lección, el certificado sigue pendiente exactamente de ella
  const pendiente = await request('POST', '/certificados', {
    headers: { Authorization: `Bearer ${loginAlumno.body.token}` },
    body: { courseId: course.id },
  });
  assert.equal(pendiente.status, 409);
  assert.equal(pendiente.body.pendingLessons.length, 1);
  assert.equal(pendiente.body.pendingLessons[0].id, ultima.id);

  // Aprueba la última lección y la completa
  const answers = getTestSlots(ultima.id).map(([pregunta]) => ({
    questionId: pregunta.id,
    chosen: pregunta.correct,
  }));
  const intento = await request('POST', '/intentos', {
    headers: { Authorization: `Bearer ${loginAlumno.body.token}` },
    body: { kind: 'lesson', lessonId: ultima.id, entry: 'after_video', answers },
  });
  assert.equal(intento.status, 201);
  await cliente.courses.completeLesson(studentId, course.id, ultima.id);

  // Emite el certificado firmado
  const emitido = await request('POST', '/certificados', {
    headers: { Authorization: `Bearer ${loginAlumno.body.token}` },
    body: { courseId: course.id },
  });
  assert.equal(emitido.status, 201);
  assert.equal(emitido.body.holderName, 'Lucía Navarro Pérez');
  assert.equal(emitido.body.status, 'vigente');
  assert.ok(emitido.body.completedAt);

  // El admin de empresa entra en el verificador y valida el código firmado
  const loginAdmin = await request('POST', '/empresa/sesion', { body: admin });
  assert.equal(loginAdmin.status, 200);
  const verificacion = await request('POST', '/empresa/verificaciones', {
    headers: { Authorization: `Bearer ${loginAdmin.body.token}` },
    body: { codigo: `${emitido.body.code}.${emitido.body.publicKey}` },
  });
  assert.equal(verificacion.status, 200);
  assert.equal(verificacion.body.status, 'vigente');
  assert.equal(verificacion.body.holderName, 'Lucía Navarro Pérez');
  assert.equal(verificacion.body.title, course.title);
});
