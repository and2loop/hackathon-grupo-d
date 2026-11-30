import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Icono } from '../../componentes/Icono.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Aviso, Etiqueta, Tarjeta } from '../../componentes/Piezas.js';
import { AnilloAvance } from '../../componentes/cursos/AnilloAvance.js';
import { porcentajeDe } from '../../componentes/cursos/TarjetaCurso.js';
import { Nota } from '../../componentes/perfil/Piezas.js';
import { Subpantalla } from '../../componentes/perfil/Subpantalla.js';
import { useCargaAlEnfocar } from '../../componentes/perfil/useCargaAlEnfocar.js';
import { abrirDestino, irALeccion, irATest } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, medidas } from '../../tema.js';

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
  const [abriendoCurso, setAbriendoCurso] = useState(null);
  const [pendiente, setPendiente] = useState(null);
  const [errorEmision, setErrorEmision] = useState(null);

  useFocusEffect(useCallback(() => {
    enfocado.current = true;
    return () => { enfocado.current = false; };
  }, []));

  function abrirCertificado(id) {
    router.push({ pathname: '/certificados/[id]', params: { id } });
  }

  async function continuarCurso(courseId) {
    setAbriendoCurso(courseId);
    setErrorEmision(null);
    try {
      const destino = await servicios.courses.getResumeTarget(studentId, courseId, 'video');
      if (destino) abrirDestino(router, destino);
      else router.push({ pathname: '/curso/[courseId]', params: { courseId } });
    } catch {
      router.push({ pathname: '/curso/[courseId]', params: { courseId } });
    } finally {
      setAbriendoCurso(null);
    }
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

  const titulosEmitidos = new Set(lista.items.map((item) => item.title));
  const pendientesDeEmitir = cursos.completed.filter((curso) => !titulosEmitidos.has(curso.title));

  return (
    <>
      {lista.items.length > 0 ? (
        <View style={{ gap: 10 }}>
          {lista.items.map(({ id, title, issuedAt }) => (
            <Tarjeta key={id} estilo={estilos.diploma} onPress={() => abrirCertificado(id)} etiqueta={`Ver certificado de ${title}`}>
              <View style={estilos.diplomaTop}>
                <View style={estilos.diplomaSello}>
                  <Icono nombre="trophy" tamano={18} color={colores.primario} />
                  <Text style={estilos.diplomaMarca}>480 ACADEMY · CERTIFICADO</Text>
                </View>
                <Etiqueta texto="Firmado" tono="verde" icono="shield" />
              </View>
              <Text style={estilos.diplomaTitulo}>{title}</Text>
              <View style={estilos.diplomaPie}>
                <Text style={estilos.diplomaFecha}>
                  {issuedAt ? `Emitido el ${formatoFecha.format(new Date(issuedAt))}` : 'Credencial oficial'}
                </Text>
                <View style={estilos.diplomaVer}>
                  <Text style={estilos.diplomaVerTexto}>Ver código</Text>
                  <Icono nombre="arrowRight" tamano={15} color={colores.primario} />
                </View>
              </View>
            </Tarjeta>
          ))}
        </View>
      ) : null}

      {pendientesDeEmitir.length > 0 ? pendientesDeEmitir.map((curso) => (
        <Tarjeta key={curso.courseId} estilo={estilos.listo}>
          <Etiqueta texto="Curso completado" tono="verde" icono="checkCircle" />
          <Text style={estilos.listoTitulo}>{curso.title}</Text>
          <Text style={estilos.listoDetalle}>
            Has completado todas las lecciones. Ya puedes emitir tu credencial oficial firmada con Ed25519.
          </Text>
          <Boton titulo="Obtener certificado" icono="trophy" cargando={emitiendo === curso.courseId}
            desactivado={emitiendo !== null || cargando} onPress={() => obtener(curso)} />
        </Tarjeta>
      )) : null}

      {cursos.active.length > 0 ? cursos.active.map((curso) => {
        const restantes = Math.max(0, curso.totalLessons - curso.completedLessons);
        return (
          <Tarjeta key={curso.courseId} estilo={estilos.enCurso}>
            <View style={estilos.enCursoFila}>
              <AnilloAvance porcentaje={porcentajeDe(curso)} tamano={58} grosor={5.5} />
              <View style={{ flex: 1, gap: 4 }}>
                <Etiqueta texto="En progreso" tono="gris" />
                <Text style={estilos.listoTitulo}>{curso.title}</Text>
                <Text style={estilos.listoDetalle}>
                  {restantes === 1
                    ? 'Te falta 1 lección y su test para obtener tu certificado.'
                    : `Llevas ${curso.completedLessons} de ${curso.totalLessons} lecciones completadas.`}
                </Text>
              </View>
            </View>
            <Boton
              titulo={restantes === 1 ? 'Completar la última lección' : 'Seguir con el curso'}
              icono="play"
              variante={restantes === 1 ? 'principal' : 'secundario'}
              cargando={abriendoCurso === curso.courseId}
              onPress={() => continuarCurso(curso.courseId)}
            />
          </Tarjeta>
        );
      }) : null}

      {lista.items.length === 0 && cursos.completed.length === 0 && cursos.active.length === 0 ? (
        <Tarjeta estilo={{ gap: 8 }}>
          <Text style={estilos.listoTitulo}>Todavía no tienes certificados</Text>
          <Text style={estilos.listoDetalle}>
            Empieza un curso desde Inicio. Cuando completes todas las lecciones y sus tests, podrás emitir y compartir tu certificado aquí.
          </Text>
        </Tarjeta>
      ) : null}

      {errorEmision ? (
        <Aviso tono="rojo" icono="alert" texto={errorEmision.fallo.message}>
          <Boton titulo="Reintentar" icono="refresh" variante="secundario" onPress={() => obtener(errorEmision.curso)} />
        </Aviso>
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

const estilos = StyleSheet.create({
  diploma: { backgroundColor: '#132D21', gap: 12 },
  diplomaTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  diplomaSello: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  diplomaMarca: { color: colores.primario, fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  diplomaTitulo: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  diplomaPie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 },
  diplomaFecha: { color: '#C6DDD0', fontSize: 13 },
  diplomaVer: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  diplomaVerTexto: { color: colores.primario, fontSize: 14, fontWeight: '700' },
  listo: { gap: 10 },
  enCurso: { gap: 14 },
  enCursoFila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  listoTitulo: { fontSize: 18, fontWeight: '700', color: colores.texto, letterSpacing: -0.2 },
  listoDetalle: { fontSize: 14, lineHeight: 20, color: colores.textoSuave },
  hueco: { gap: medidas.separacion },
});
