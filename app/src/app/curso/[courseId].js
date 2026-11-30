import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { AnilloAvance } from '../../componentes/cursos/AnilloAvance.js';
import { porcentajeDe } from '../../componentes/cursos/TarjetaCurso.js';
import { useCargaAlVolver } from '../../componentes/cursos/useCargaAlVolver.js';
import { findLesson, secondsToMMSS } from '../../catalogo.js';
import { abrirDestino, irALeccion } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, medidas } from '../../tema.js';

const ESTADOS = { pending: 'Pendiente', in_progress: 'En curso', completed: 'Completada' };

/** Temario de un curso: módulos y lecciones con su estado. Cada lección abre Lección. */
export default function Temario() {
  const { courseId } = useLocalSearchParams();
  const router = useRouter();
  const { servicios, studentId } = useSesion();
  const { datos, error, cargando, recargar } = useCargaAlVolver(async () => {
    const [temario, destino] = await Promise.all([
      servicios.courses.getCourseOutline(studentId, courseId),
      servicios.courses.getResumeTarget(studentId, courseId, 'video'),
    ]);
    return { temario, destino };
  }, [studentId, courseId]);
  const [abriendo, setAbriendo] = useState(null);
  const [errorAccion, setErrorAccion] = useState(null);

  /** Abre una lección en su marcador de vídeo (o en el 0 si no tiene). */
  async function abrirLeccion(lessonId) {
    setAbriendo(lessonId);
    setErrorAccion(null);
    try {
      const { target } = await servicios.courses.getLessonTarget(studentId, courseId, lessonId, 'video');
      irALeccion(router, { lessonId, positionSeconds: target.positionSeconds });
    } catch (fallo) {
      setErrorAccion(fallo);
    } finally {
      setAbriendo(null);
    }
  }

  const cabecera = <Stack.Screen options={{ title: 'Temario' }} />;

  if (!datos) {
    return (
      <Pantalla>
        {cabecera}
        {cargando ? <Cargando /> : <ErrorConReintento error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { temario, destino } = datos;
  if (!temario) {
    return (
      <Pantalla>
        {cabecera}
        <Text style={estilos.texto}>Todavía no estás inscrito en este curso. Empiézalo desde Inicio.</Text>
      </Pantalla>
    );
  }

  const siguiente = destino ? findLesson(destino.lessonId) : null;

  return (
    <Pantalla>
      {cabecera}
      <View style={estilos.resumen}>
        <AnilloAvance porcentaje={porcentajeDe(temario)} tamano={64} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={estilos.titulo}>{temario.title}</Text>
          <Text style={estilos.detalle}>{temario.progressLabel}</Text>
        </View>
      </View>

      {destino && siguiente ? (
        <View style={estilos.siguiente}>
          <Text style={estilos.siguienteTexto}>
            Siguiente: {destino.lessonId} {siguiente.title}
            {destino.positionSeconds > 0 ? `, desde ${secondsToMMSS(destino.positionSeconds)}` : ''}
          </Text>
          <Boton
            titulo={destino.positionSeconds > 0 ? 'Continuar' : 'Empezar'}
            onPress={() => abrirDestino(router, destino)}
          />
        </View>
      ) : null}

      {errorAccion ? (
        <Text style={estilos.error}>{errorAccion.message ?? 'No se ha podido abrir la lección.'}</Text>
      ) : null}

      {temario.modules.map((modulo) => (
        <View key={modulo.moduleId} style={{ marginTop: 8 }}>
          <Grupo titulo={`Módulo ${modulo.moduleId}: ${modulo.title}`}>
            {modulo.lessons.map((leccion, i) => (
              <Fila
                key={leccion.lessonId}
                titulo={`${leccion.status === 'completed' ? '✓ ' : ''}${leccion.lessonId} ${leccion.title}`}
                detalle={`${ESTADOS[leccion.status] ?? leccion.status} · ${secondsToMMSS(leccion.durationSeconds)}`}
                derecha={abriendo === leccion.lessonId ? 'Abriendo…' : undefined}
                onPress={() => abrirLeccion(leccion.lessonId)}
                ultima={i === modulo.lessons.length - 1}
              />
            ))}
          </Grupo>
        </View>
      ))}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  resumen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 16,
  },
  titulo: { fontSize: 19, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: 14, color: colores.textoSuave },
  siguiente: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 12 },
  siguienteTexto: { fontSize: 16, fontWeight: '600', color: colores.texto },
  texto: { fontSize: 15, color: colores.texto },
  error: { fontSize: 14, color: colores.error },
});
