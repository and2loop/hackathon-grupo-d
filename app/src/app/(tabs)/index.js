import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Baldosa, Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Aviso, Tarjeta } from '../../componentes/Piezas.js';
import { useCargaAlVolver } from '../../componentes/cursos/useCargaAlVolver.js';
import { TarjetaVideo } from '../../componentes/inicio/TarjetaVideo.js';
import { course, findLesson, findModuleOfLesson } from '../../catalogo.js';
import { abrirDestino, irALeccion } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores } from '../../tema.js';

/** Secciones del descubrimiento, en el orden del contrato de Inicio. */
const SECCIONES = [
  ['newCourses', 'Novedades'],
  ['trending', 'Tendencias'],
  ['promoted', 'Promocionados'],
  ['explore', 'Explorar cursos'],
];

/** Icono y tono para las filas de cursos (como las baldosas de colores del mockup). */
const BALDOSAS_CURSO = [
  { icono: 'code', tono: 'primario' },
  { icono: 'shield', tono: 'secundario' },
  { icono: 'chart', tono: 'oscuro' },
  { icono: 'layers', tono: 'suave' },
];

/** «te quedan N min» redondeando hacia arriba; con menos de un minuto, «casi has terminado». */
function textoRestante(segundos) {
  if (segundos < 60) return 'casi has terminado';
  const minutos = Math.ceil(segundos / 60);
  return `te quedan ${minutos} min`;
}

/** Primera lección de un curso del catálogo empaquetado (para su miniatura), si lo tenemos. */
function primeraLeccion(courseId) {
  return courseId === course.id ? course.modules[0]?.lessons[0] ?? null : null;
}

/** Inicio, layout 2 «Vídeo grande»: retomar la lección a medias con un toque y ver otros cursos. */
export default function Inicio() {
  const router = useRouter();
  const { servicios, studentId, sesion } = useSesion();
  const { datos, error, cargando, recargar } = useCargaAlVolver(
    () => servicios.home.getHome(studentId),
    [studentId],
  );
  const [empezando, setEmpezando] = useState(null);
  const [errorAccion, setErrorAccion] = useState(null);

  async function empezar(courseId) {
    setEmpezando(courseId);
    setErrorAccion(null);
    try {
      const destino = await servicios.home.startCourse(studentId, courseId);
      // `null`: el curso se terminó con Inicio abierto. Refrescamos la vista.
      if (destino) abrirDestino(router, destino);
      else recargar();
    } catch (fallo) {
      setErrorAccion(fallo);
    } finally {
      setEmpezando(null);
    }
  }

  const saludo = sesion?.nombre ? `Hola, ${sesion.nombre}` : 'Hola';

  if (!datos) {
    return (
      <Pantalla titulo={saludo} onRefrescar={recargar} cargando={cargando}>
        {cargando ? <Cargando forma="inicio" /> : <ErrorConReintento error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { continuation, discovery } = datos;
  const todos = SECCIONES.flatMap(([clave]) => discovery[clave]);
  // Sin lección en curso, el primer curso disponible pasa a la tarjeta grande (para que el alumno nuevo empiece en un toque).
  const destacado = !continuation ? todos[0] ?? null : null;

  let principal;
  if (continuation) {
    const leccion = findLesson(continuation.lessonId);
    const modulo = findModuleOfLesson(continuation.lessonId);
    const empezada = continuation.status === 'in_progress';
    principal = (
      <TarjetaVideo
        youtubeId={leccion?.video.youtubeId}
        positionSeconds={continuation.positionSeconds}
        durationSeconds={continuation.durationSeconds}
        insignia={empezada ? 'En curso' : 'Siguiente lección'}
        titulo={`${empezada ? 'Continuar' : 'Empezar'} ${continuation.courseTitle}`}
        lineas={[
          `${continuation.lessonId} ${continuation.lessonTitle} · ${textoRestante(continuation.remainingSeconds)}`,
          ...(modulo ? [`Módulo ${modulo.number}: ${modulo.title}`] : []),
        ]}
        etiqueta={empezada ? 'Continuar' : 'Empezar'}
        onPress={() => irALeccion(router, {
          lessonId: continuation.lessonId,
          positionSeconds: continuation.positionSeconds,
        })}
      />
    );
  } else if (destacado) {
    const leccion = primeraLeccion(destacado.courseId);
    principal = (
      <TarjetaVideo
        youtubeId={leccion?.video.youtubeId}
        insignia="Empieza aquí"
        titulo={destacado.title}
        lineas={[`${destacado.totalLessons} lecciones · ${destacado.channel}`]}
        etiqueta="Empezar el curso"
        ocupado={empezando === destacado.courseId}
        onPress={() => empezar(destacado.courseId)}
      />
    );
  } else {
    principal = (
      <Tarjeta estilo={estilos.aviso}>
        <View style={estilos.avisoFila}>
          <Baldosa icono="trophy" tono="primario" tamano={44} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.avisoTitulo}>¡Todo completado!</Text>
            <Text style={estilos.avisoTexto}>
              Has terminado los cursos disponibles. Puedes repasar el temario en Mis cursos.
            </Text>
          </View>
        </View>
        <Boton titulo="Ir a Mis cursos" icono="book" variante="secundario" onPress={() => router.navigate('/cursos')} />
      </Tarjeta>
    );
  }

  return (
    <Pantalla
      titulo={saludo}
      subtitulo={!continuation && destacado ? 'Empieza tu primer curso en un toque.' : undefined}
      onRefrescar={recargar}
      cargando={cargando}
    >
      {principal}
      {errorAccion ? (
        <Aviso tono="rojo" icono="alert" texto={errorAccion.message ?? 'No se ha podido empezar el curso.'} />
      ) : null}

      {SECCIONES.map(([clave, titulo], indiceSeccion) => {
        const tarjetas = discovery[clave].filter((tarjeta) => tarjeta !== destacado);
        if (tarjetas.length === 0) return null;
        return (
          <View key={clave} style={estilos.seccion}>
            <Grupo titulo={titulo}>
              {tarjetas.map((tarjeta, i) => {
                const aspecto = BALDOSAS_CURSO[(indiceSeccion + i) % BALDOSAS_CURSO.length];
                return (
                  <Fila
                    key={tarjeta.courseId}
                    izquierda={<Baldosa icono={aspecto.icono} tono={aspecto.tono} tamano={46} />}
                    titulo={tarjeta.title}
                    detalle={tarjeta.description ?? `${tarjeta.totalLessons} lecciones · ${tarjeta.channel}`}
                    derecha={empezando === tarjeta.courseId ? 'Abriendo…' : undefined}
                    onPress={() => empezar(tarjeta.courseId)}
                    ultima={i === tarjetas.length - 1}
                  />
                );
              })}
            </Grupo>
          </View>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  seccion: { marginTop: 4 },
  aviso: { gap: 14 },
  avisoFila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avisoTitulo: { fontSize: 17, fontWeight: '700', color: colores.texto },
  avisoTexto: { fontSize: 14, color: colores.textoSuave, lineHeight: 20 },
});
