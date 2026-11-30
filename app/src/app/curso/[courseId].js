import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Icono } from '../../componentes/Icono.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Aviso, Etiqueta, Tarjeta } from '../../componentes/Piezas.js';
import { AnilloAvance } from '../../componentes/cursos/AnilloAvance.js';
import { porcentajeDe } from '../../componentes/cursos/TarjetaCurso.js';
import { useCargaAlVolver } from '../../componentes/cursos/useCargaAlVolver.js';
import { findLesson, secondsToMMSS } from '../../catalogo.js';
import { abrirDestino, irALeccion } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores } from '../../tema.js';

const ESTADOS = { pending: 'Pendiente', in_progress: 'En curso', completed: 'Completada' };

/** Indicador visual del estado de una lección dentro del temario. */
function MarcaEstado({ estado, numero }) {
  if (estado === 'completed') {
    return (
      <View style={[estilos.marca, estilos.marcaHecha]}>
        <Icono nombre="check" tamano={16} color={colores.primarioTexto} grosor={2.6} />
      </View>
    );
  }
  if (estado === 'in_progress') {
    return (
      <View style={[estilos.marca, estilos.marcaCurso]}>
        <Icono nombre="play" tamano={13} color={colores.sobrePrimario} estilo={{ marginLeft: 1 }} />
      </View>
    );
  }
  return (
    <View style={[estilos.marca, estilos.marcaPendiente]}>
      <Text style={estilos.marcaNumero}>{numero}</Text>
    </View>
  );
}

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
      <Pantalla onRefrescar={recargar} cargando={cargando}>
        {cabecera}
        {cargando ? <Cargando forma="cursos" /> : <ErrorConReintento error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { temario, destino } = datos;
  if (!temario) {
    return (
      <Pantalla titulo="Temario">
        {cabecera}
        <Tarjeta>
          <Text style={estilos.texto}>Todavía no estás inscrito en este curso. Empiézalo desde Inicio.</Text>
        </Tarjeta>
      </Pantalla>
    );
  }

  const siguiente = destino ? findLesson(destino.lessonId) : null;

  return (
    <Pantalla onRefrescar={recargar} cargando={cargando}>
      {cabecera}
      <Tarjeta estilo={estilos.resumen}>
        <AnilloAvance porcentaje={porcentajeDe(temario)} tamano={66} grosor={6} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={estilos.titulo} accessibilityRole="header">{temario.title}</Text>
          <Text style={estilos.detalle}>{temario.progressLabel}</Text>
        </View>
      </Tarjeta>

      {destino && siguiente ? (
        <Tarjeta estilo={estilos.siguiente}>
          <Etiqueta
            texto={destino.positionSeconds > 0 ? `Desde ${secondsToMMSS(destino.positionSeconds)}` : 'Siguiente lección'}
            tono="verde"
            icono="play"
          />
          <Text style={estilos.siguienteTexto}>
            {destino.lessonId} {siguiente.title}
          </Text>
          <Boton
            titulo={destino.positionSeconds > 0 ? 'Continuar lección' : 'Empezar lección'}
            icono="play"
            onPress={() => abrirDestino(router, destino)}
          />
        </Tarjeta>
      ) : null}

      {temario.status === 'completed' ? (
        <Boton titulo="Ver certificados" icono="trophy" variante="secundario"
          onPress={() => router.push('/certificados')} />
      ) : null}

      {errorAccion ? (
        <Aviso tono="rojo" icono="alert" texto={errorAccion.message ?? 'No se ha podido abrir la lección.'} />
      ) : null}

      {temario.modules.map((modulo) => (
        <View key={modulo.moduleId} style={{ marginTop: 4 }}>
          <Grupo titulo={`Módulo ${modulo.moduleId} · ${modulo.title}`}>
            {modulo.lessons.map((leccion, i) => (
              <Fila
                key={leccion.lessonId}
                izquierda={<MarcaEstado estado={leccion.status} numero={leccion.lessonId} />}
                titulo={`${leccion.lessonId} ${leccion.title}`}
                detalle={ESTADOS[leccion.status] ?? leccion.status}
                derecha={abriendo === leccion.lessonId ? 'Abriendo…' : secondsToMMSS(leccion.durationSeconds)}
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
  resumen: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titulo: { fontSize: 21, fontWeight: '800', color: colores.texto, letterSpacing: -0.3 },
  detalle: { fontSize: 14, color: colores.textoSuave },
  siguiente: { gap: 10 },
  siguienteTexto: { fontSize: 17, fontWeight: '700', color: colores.texto, lineHeight: 22 },
  texto: { fontSize: 15, color: colores.texto },
  marca: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  marcaHecha: { backgroundColor: colores.primarioSuave },
  marcaCurso: { backgroundColor: colores.primario },
  marcaPendiente: { backgroundColor: colores.fondo, borderWidth: 1.5, borderColor: colores.linea },
  marcaNumero: { fontSize: 11, fontWeight: '700', color: colores.textoSuave, fontVariant: ['tabular-nums'] },
});
