import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Nota } from '../../componentes/perfil/Piezas.js';
import { Subpantalla } from '../../componentes/perfil/Subpantalla.js';
import { useCargaAlEnfocar } from '../../componentes/perfil/useCargaAlEnfocar.js';
import { irALeccion, irATest } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';

const formatoFecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' });

function ListaCertificados({ servicios, studentId }) {
  const router = useRouter();
  const { datos, error, cargando, recargar } = useCargaAlEnfocar(async () => {
    const [lista, cursos] = await Promise.all([
      servicios.profile.getCertificates(studentId),
      servicios.courses.listMyCourses(studentId),
    ]);
    return { lista, cursos };
  }, [servicios, studentId]);
  const enfocado = useRef(false);
  const enCurso = useRef(false);
  const [emitiendo, setEmitiendo] = useState(null);
  const [pendiente, setPendiente] = useState(null);
  const [errorEmision, setErrorEmision] = useState(null);

  useFocusEffect(useCallback(() => {
    enfocado.current = true;
    return () => { enfocado.current = false; };
  }, []));

  function abrirCertificado(id) {
    router.push({ pathname: '/certificados/[id]', params: { id } });
  }

  async function obtener(curso) {
    if (enCurso.current) return;
    enCurso.current = true;
    setEmitiendo(curso.courseId);
    setErrorEmision(null);
    setPendiente(null);
    try {
      const respuesta = await servicios.certificates.obtainCertificate(studentId, curso.courseId);
      if (respuesta.status === 'pending') {
        setPendiente(respuesta);
      } else {
        recargar();
        if (enfocado.current) abrirCertificado(respuesta.certificate.id);
      }
    } catch (fallo) {
      setErrorEmision({ fallo, curso });
    } finally {
      enCurso.current = false;
      setEmitiendo(null);
    }
  }

  if (!datos && cargando) return <Cargando />;
  if (!datos || error) return <ErrorConReintento error={error} onReintentar={recargar} />;

  const { lista, cursos } = datos;
  if (lista.status === 'unavailable' || lista.status === 'error') {
    return <ErrorConReintento error={lista} onReintentar={recargar} />;
  }

  return (
    <>
      {lista.items.length > 0 ? (
        <Grupo titulo="Tus certificados">
          {lista.items.map(({ id, title, issuedAt }, indice) => (
            <Fila key={id} icono="trophy" titulo={title}
              detalle={issuedAt ? formatoFecha.format(new Date(issuedAt)) : undefined}
              onPress={() => abrirCertificado(id)} ultima={indice === lista.items.length - 1} />
          ))}
        </Grupo>
      ) : <Nota>{lista.message}</Nota>}

      {cursos.completed.length > 0 ? cursos.completed.map((curso) => (
        <View key={curso.courseId} style={{ gap: 8 }}>
          <Nota>{curso.title}</Nota>
          <Boton titulo="Obtener certificado" icono="trophy" cargando={emitiendo === curso.courseId}
            desactivado={emitiendo !== null || cargando} onPress={() => obtener(curso)} />
        </View>
      )) : (
        <Nota>Cuando termines un curso, podrás solicitar su certificado aquí.</Nota>
      )}

      {errorEmision ? (
        <View style={{ gap: 8 }}>
          <Nota tono="error">{errorEmision.fallo.message}</Nota>
          <Boton titulo="Reintentar" icono="refresh" variante="secundario" onPress={() => obtener(errorEmision.curso)} />
        </View>
      ) : null}
      {pendiente && !pendiente.enrolled ? <Nota>Inscríbete en el curso para obtener el certificado.</Nota> : null}
      {pendiente?.enrolled && pendiente.pendingLessons.length > 0 ? (
        <Grupo titulo="Lecciones pendientes de acreditar">
          {pendiente.pendingLessons.map(({ id, title, reason }, indice) => (
            <Fila key={id} titulo={`${id} · ${title}`}
              detalle={reason === 'passed_test' ? 'Aprueba el test de la lección' : 'Confirma que has terminado la lección'}
              ultima={indice === pendiente.pendingLessons.length - 1}
              onPress={() => reason === 'passed_test'
                ? irATest(router, { lessonId: id, entry: 'before_video' })
                : irALeccion(router, { lessonId: id })}
            />
          ))}
        </Grupo>
      ) : null}
    </>
  );
}

export default function Certificados() {
  const { sesion, servicios, studentId } = useSesion();
  return (
    <Subpantalla titulo="Certificados">
      {servicios ? <ListaCertificados key={sesion.token} servicios={servicios} studentId={studentId} /> : null}
    </Subpantalla>
  );
}
