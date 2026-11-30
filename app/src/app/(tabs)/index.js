import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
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
      <Pantalla titulo={saludo}>
        {cargando ? <Cargando /> : <ErrorConReintento error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { continuation, discovery } = datos;
  const todos = SECCIONES.flatMap(([clave]) => discovery[clave]);
  // Sin lección a medias, el primer curso del descubrimiento va arriba, en grande.
  const destacado = continuation ? null : todos[0] ?? null;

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
        titulo={`${empezada ? 'Continuar' : 'Empezar'} ${continuation.courseTitle}`}
        lineas={[
          `${continuation.lessonId} ${continuation.lessonTitle}, ${textoRestante(continuation.remainingSeconds)}`,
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
        titulo={destacado.title}
        lineas={[`${destacado.totalLessons} lecciones · ${destacado.channel}`]}
        etiqueta="Empezar el curso"
        ocupado={empezando === destacado.courseId}
        onPress={() => empezar(destacado.courseId)}
      />
    );
  } else {
    principal = (
      <View style={estilos.aviso}>
        <Text style={estilos.avisoTexto}>
          Has terminado los cursos disponibles. Puedes repasar el temario en Mis cursos.
        </Text>
        <Boton titulo="Ir a Mis cursos" variante="secundario" onPress={() => router.navigate('/cursos')} />
      </View>
    );
  }

  return (
    <Pantalla titulo={saludo}>
      {!continuation && destacado ? (
        <Text style={estilos.entradilla}>Empieza tu primer curso.</Text>
      ) : null}
      {principal}
      {errorAccion ? (
        <Text style={estilos.error}>{errorAccion.message ?? 'No se ha podido empezar el curso.'}</Text>
      ) : null}

      {SECCIONES.map(([clave, titulo]) => {
        const tarjetas = discovery[clave].filter((tarjeta) => tarjeta !== destacado);
        if (tarjetas.length === 0) return null;
        return (
          <View key={clave} style={estilos.seccion}>
            <Grupo titulo={titulo}>
              {tarjetas.map((tarjeta, i) => (
                <Fila
                  key={tarjeta.courseId}
                  titulo={tarjeta.title}
                  detalle={tarjeta.description ?? `${tarjeta.totalLessons} lecciones · ${tarjeta.channel}`}
                  derecha={empezando === tarjeta.courseId ? 'Abriendo…' : undefined}
                  onPress={() => empezar(tarjeta.courseId)}
                  ultima={i === tarjetas.length - 1}
                />
              ))}
            </Grupo>
          </View>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  entradilla: { fontSize: 15, color: colores.textoSuave, marginTop: -6 },
  seccion: { marginTop: 12 },
  aviso: { backgroundColor: colores.superficie, borderRadius: 14, padding: 16, gap: 12 },
  avisoTexto: { fontSize: 15, color: colores.texto },
  error: { fontSize: 14, color: colores.error },
});
