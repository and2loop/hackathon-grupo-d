import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHttpCertificates } from '../../src/certificados/index.js';
import { createProfileService } from '../../src/perfil/index.js';
import { conServidor, crearCliente } from '../cuentas/servidor.mjs';

const studentId = 'alumno';
const fecha = '2026-11-30T00:30:00.000Z';
const detalle = {
  id: 'id-certificado', courseId: 'java-desde-0', edition: '1', issuer: '480 Academy',
  holderName: 'Alex García', title: 'Java', issuedAt: fecha, completedAt: '2026-11-28T10:30:00.000Z',
  code: '0123456789012345678901', publicKey: 'a'.repeat(59), status: 'vigente',
};

test('adapta la lista para Perfil, recupera el detalle y tipifica una emisión incompleta', async () => {
  const pendientes = [{ id: '1.2', title: 'Algoritmos', reason: 'passed_test' }];
  const respuestas = [
    { status: 200, body: [{ id: detalle.id, title: detalle.title, issuedAt: fecha, code: detalle.code }] },
    { status: 200, body: detalle },
    { status: 409, body: { code: 'COURSE_INCOMPLETE', enrolled: true, pendingLessons: pendientes } },
    { status: 201, body: detalle },
    { status: 200, body: detalle },
  ];
  const llamadas = [];
  const adaptador = createHttpCertificates(async (id, solicitud) => {
    assert.equal(id, studentId);
    llamadas.push(solicitud);
    return respuestas.shift();
  });

  assert.deepEqual(await adaptador.listIssuedCertificates(studentId), [
    { id: detalle.id, title: detalle.title, issuedAt: '2026-11-30', studentId },
  ]);
  assert.deepEqual(await adaptador.getCertificate(studentId, detalle.id), detalle);
  assert.deepEqual(await adaptador.obtainCertificate(studentId, detalle.courseId), {
    status: 'pending', enrolled: true, pendingLessons: pendientes,
  });
  for (const created of [true, false]) {
    assert.deepEqual(await adaptador.obtainCertificate(studentId, detalle.courseId), {
      status: 'issued', created, certificate: detalle,
    });
  }
  assert.deepEqual(llamadas.slice(0, 3), [
    { method: 'GET', path: '/certificados' },
    { method: 'GET', path: '/certificados/id-certificado' },
    { method: 'POST', path: '/certificados', body: { courseId: detalle.courseId } },
  ]);
});

test('integra Perfil con la sesión y distingue la lista vacía, el servicio ausente y un fallo recuperable', async (t) => {
  const { request } = await conServidor(t);
  const { body: sesion } = await request('POST', '/registro', {
    body: { usuario: 'perfil', contraseña: 'temporal', nombre: 'Alex García' },
  });
  const { courses, profileStore, enviar } = crearCliente(request, sesion);
  const { studentId } = sesion;
  const modo = (send) => createProfileService({ courses, profileStore, certificates: createHttpCertificates(send) });

  const perfil = modo(enviar);
  assert.equal((await perfil.getProfile(studentId)).sections.find(({ id }) => id === 'certificates').available, true);
  assert.equal((await perfil.getCertificates(studentId)).status, 'empty');
  assert.equal((await perfil.getPrivacy(studentId)).data.find(({ id }) => id === 'certificates').status, 'active');

  const sinRuta = modo(async () => ({ status: 404, body: { code: 'NOT_FOUND' } }));
  assert.equal((await sinRuta.getCertificates(studentId)).status, 'unavailable');

  const sinRed = modo(async () => { throw new Error('Fallo de red'); });
  assert.equal((await sinRed.getCertificates(studentId)).status, 'error');
  const detallePropio = createHttpCertificates(enviar);
  await assert.rejects(detallePropio.getCertificate(studentId, 'inexistente'), { code: 'CERTIFICATE_NOT_AVAILABLE' });
  await assert.rejects(detallePropio.getCertificate('otra-sesion', 'inexistente'), { code: 'CERTIFICATES_ERROR' });
});
