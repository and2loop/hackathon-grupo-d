import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Acceso, Aviso, Tarjeta } from '../../componentes/leccion/Piezas.js';
import { useMarcador } from '../../componentes/leccion/useMarcador.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Etiqueta } from '../../componentes/Piezas.js';
import { useCarga } from '../../componentes/useCarga.js';
// Sin extensión: así Metro elige VideoYouTube.web.js en el navegador.
import { VideoYouTube } from '../../componentes/VideoYouTube';
import { COURSE_ID, secondsToMMSS } from '../../catalogo.js';
import { irAShorts, irATest, irATutor } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';

const ESTADOS = { pending: 'Pendiente', in_progress: 'En curso', completed: 'Completada' };

/** Espera el segundo real del reproductor, pero no más de 1,5 s (si no responde, usa el último conocido). */
function conLimite(promesa, porDefecto) {
  return Promise.race([
    Promise.resolve(promesa).then((s) => (typeof s === 'number' ? s : porDefecto)).catch(() => porDefecto),
    new Promise((resolver) => setTimeout(() => resolver(porDefecto), 1500)),
  ]);
}

/**
 * Lección (mockup 3, layout «Acciones»): vídeo anclado al segundo, accesos a Shorts, Test y Tutor,
 * «¿Ya sabes esto?», apartados con su minuto y marcador. Contrato: src/leccion/README.md.
 */
export default function Leccion() {
  const params = useLocalSearchParams();
  const lessonId = String(params.lessonId);
  const pedido = params.positionSeconds === undefined ? undefined : Number(params.positionSeconds);
  const segmentTitle = typeof params.segmentTitle === 'string' ? params.segmentTitle : undefined;
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const ids = useMemo(() => ({ courseId: COURSE_ID, lessonId }), [lessonId]);

  const { datos, error, cargando, recargar } = useCarga(
    () => servicios.lesson.loadLesson(
      studentId,
      Number.isFinite(pedido) ? { ...ids, mode: 'video', positionSeconds: pedido } : ids,
    ),
    [lessonId, pedido],
  );
  const duracion = datos?.video.durationSeconds ?? 0;
  const { guardar, fallo, reintentar } = useMarcador(servicios, studentId, ids, duracion);

  const video = useRef(null);
  const [reproducir, setReproducir] = useState(false);
  const reproduciendo = useRef(false);
  const empezado = useRef(false);
  const ultimo = useRef(0);
  const activa = useRef(true);
  const [fin, setFin] = useState(null);
  const [accion, setAccion] = useState({ ocupado: null, error: null });
  const [cursoTerminado, setCursoTerminado] = useState(false);
  /** Pantalla completa: se ocultan la cabecera, la barra de estado y el resto de la lección. */
  const [completa, setCompleta] = useState(false);

  // Al cargar la ficha: punto de partida y, si se abre en el último segundo, se ofrece otra vez la acción final.
  useEffect(() => {
    if (!datos) return;
    ultimo.current = datos.positionSeconds;
    if (datos.positionSeconds >= datos.video.durationSeconds) {
      setFin({ test: datos.test.available, canConfirm: !datos.test.available });
    }
  }, [datos]);

  const tiempoActual = useCallback(
    () => conLimite(video.current?.tiempo(), ultimo.current),
    [],
  );

  /** Guarda el punto real y espera; se usa antes de abrir otra pantalla. */
  const guardarAhora = useCallback(async () => {
    if (!empezado.current) return;
    const segundos = reproduciendo.current ? await tiempoActual() : ultimo.current;
    ultimo.current = segundos;
    await guardar(segundos);
  }, [guardar, tiempoActual]);

  // Al perder el foco (se abre Test, Shorts o se vuelve atrás): pausa, guarda y descarta notificaciones tardías.
  const guardarAlSalir = useRef(guardarAhora);
  guardarAlSalir.current = guardarAhora;
  useFocusEffect(useCallback(() => {
    activa.current = true;
    return () => {
      activa.current = false;
      setReproducir(false);
      guardarAlSalir.current();
    };
  }, []));

  const onEstado = useCallback(async (estado) => {
    if (!activa.current) return;
    if (estado === 'playing') {
      reproduciendo.current = true;
      setReproducir(true);
      if (!empezado.current) {
        // Primer «play»: se guarda el punto inicial, incluido el 0.
        empezado.current = true;
        const segundos = await tiempoActual();
        ultimo.current = segundos;
        guardar(segundos);
      }
    } else if (estado === 'paused') {
      reproduciendo.current = false;
      setReproducir(false);
      const segundos = await tiempoActual();
      ultimo.current = segundos;
      guardar(segundos);
    }
  }, [guardar, tiempoActual]);

  const onTiempo = useCallback((segundos) => {
    if (!activa.current) return;
    ultimo.current = segundos;
    guardar(segundos);
  }, [guardar]);

  const onFin = useCallback(async () => {
    if (!activa.current) return;
    reproduciendo.current = false;
    setReproducir(false);
    ultimo.current = duracion;
    await guardar(duracion);
    try {
      const resultado = await servicios.lesson.finishVideo(studentId, ids);
      setFin({ test: resultado.test.available, canConfirm: resultado.canConfirm });
    } catch (e) {
      setAccion({ ocupado: null, error: e });
    }
  }, [duracion, guardar, servicios, studentId, ids]);

  const saltarA = useCallback((segundos) => {
    video.current?.irA(segundos);
    ultimo.current = segundos;
    empezado.current = true;
    setReproducir(true);
    guardar(segundos);
  }, [guardar]);

  /** Guarda el punto y después abre la otra pantalla. */
  const abrir = useCallback(async (nombre, navegar) => {
    setAccion({ ocupado: nombre, error: null });
    await guardarAhora();
    setAccion({ ocupado: null, error: null });
    navegar();
  }, [guardarAhora]);

  const confirmar = useCallback(async () => {
    setAccion({ ocupado: 'confirmar', error: null });
    try {
      const { nextTarget } = await servicios.lesson.confirmAndContinue(studentId, ids, 'video_finished');
      setAccion({ ocupado: null, error: null });
      if (nextTarget) router.replace({ pathname: '/leccion/[lessonId]', params: { lessonId: nextTarget.lessonId } });
      else setCursoTerminado(true);
    } catch (e) {
      setAccion({ ocupado: null, error: e });
    }
  }, [servicios, studentId, ids, router]);

  if (!servicios) return null;
  if (cargando && !datos) return <Pantalla><Cargando forma="leccion" texto="Abriendo la lección…" /></Pantalla>;
  if (error && !datos) {
    return (
      <Pantalla>
        <ErrorConReintento error={error} onReintentar={recargar} />
        {error.code === 'NOT_ENROLLED'
          ? <Boton titulo="Ir a Inicio" icono="home" variante="secundario" onPress={() => router.replace('/')} />
          : null}
      </Pantalla>
    );
  }

  const { lesson, module, course, video: datosVideo, sections, shorts, test } = datos;
  const anchoVideo = Math.min(width, 700) - medidas.hueco * 2;
  const abrirTest = (entry) => abrir(entry, () => irATest(router, { lessonId, entry }));
  const tonoEstado = lesson.status === 'completed' ? 'verde' : lesson.status === 'in_progress' ? 'cian' : 'gris';

  // El vídeo va fijo arriba (fuera del desplazamiento): se ve mientras se leen los apartados y, en
  // pantalla completa, este mismo reproductor ocupa toda la pantalla sin volver a cargarse.
  const reproductorFijo = (
    <View style={completa ? estilos.zonaCompleta : estilos.zonaVideo}>
      <Stack.Screen options={{ headerShown: !completa }} />
      <StatusBar hidden={completa} />
      <View style={[estilos.video, completa ? estilos.videoCompleto : sombras.tarjeta]}>
        <VideoYouTube
          ref={video}
          youtubeId={datosVideo.youtubeId}
          inicio={datos.positionSeconds}
          duracion={datosVideo.durationSeconds}
          reproducir={reproducir}
          onAlternar={() => setReproducir((r) => !r)}
          onTiempo={onTiempo}
          onFin={onFin}
          onEstado={onEstado}
          alto={Math.round((anchoVideo * 9) / 16)}
          onPantallaCompleta={setCompleta}
        />
      </View>
    </View>
  );

  return (
    <Pantalla arriba={reproductorFijo}>
      {segmentTitle ? (
        <Aviso texto={`Repasando: ${segmentTitle}`}>
          <Boton
            titulo="Volver donde estabas"
            icono="back"
            compacto
            variante="secundario"
            onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/leccion/[lessonId]', params: { lessonId } }))}
          />
        </Aviso>
      ) : null}

      {fallo ? (
        <Aviso tono="error" texto={`No se ha guardado tu punto (${secondsToMMSS(fallo.segundos)}). ${fallo.error?.message ?? ''}`}>
          <Boton titulo="Reintentar" icono="refresh" compacto variante="secundario" onPress={reintentar} />
        </Aviso>
      ) : null}

      <View style={estilos.cabeceraLeccion}>
        <Text style={estilos.titulo} accessibilityRole="header">{lesson.id} {lesson.title}</Text>
        <Text style={estilos.detalle}>{course.title}, módulo {module.id}: {module.title}</Text>
        <View style={estilos.filaEstado}>
          <Etiqueta
            texto={ESTADOS[lesson.status] ?? lesson.status}
            tono={tonoEstado}
            icono={lesson.status === 'completed' ? 'check' : lesson.status === 'in_progress' ? 'play' : 'clock'}
          />
        </View>
      </View>

      {accion.error ? (
        <Aviso tono="error" texto={accion.error.message ?? 'Algo ha fallado.'} />
      ) : null}

      {cursoTerminado ? (
        <Tarjeta
          titulo="Curso terminado"
          texto="Has completado todas las lecciones del curso."
          boton="Volver a Inicio"
          iconoBoton="home"
          onPress={() => router.replace('/')}
        />
      ) : fin?.canConfirm ? (
        <Tarjeta
          titulo="Has terminado el vídeo"
          texto="Esta lección no tiene test. Confírmala para pasar a la siguiente."
          boton="Confirmar y continuar"
          iconoBoton="check"
          onPress={confirmar}
          cargando={accion.ocupado === 'confirmar'}
        />
      ) : fin?.test ? (
        <Tarjeta
          titulo="Has terminado el vídeo"
          texto={`Haz el test de ${test.count} preguntas. Con 6 aciertos, la lección cuenta como hecha.`}
          boton="Hacer el test"
          iconoBoton="rev"
          onPress={() => abrirTest('after_video')}
          cargando={accion.ocupado === 'after_video'}
        />
      ) : null}

      <View style={estilos.accesos}>
        <Acceso
          icono="film"
          titulo="Shorts"
          dato={shorts.available ? `${shorts.count} ${shorts.count === 1 ? 'clip' : 'clips'}` : 'Sin clips'}
          etiqueta={`Shorts, ${shorts.count} ${shorts.count === 1 ? 'clip' : 'clips'}`}
          onPress={shorts.available ? () => abrir('shorts', () => irAShorts(router, { lessonId })) : undefined}
        />
        <Acceso
          icono="rev"
          titulo="Test"
          dato={test.available ? `${test.count} preguntas` : 'No disponible'}
          etiqueta={test.available ? `Test, ${test.count} preguntas` : 'Test no disponible'}
          onPress={test.available ? () => abrirTest('after_video') : undefined}
        />
        <Acceso
          icono="chat"
          titulo="Tutor"
          dato="Pregunta dudas"
          etiqueta="Tutor digital: pregunta tus dudas sobre esta lección"
          onPress={() => abrir('tutor', () => irATutor(router, { lessonId }))}
        />
      </View>

      {/* Sin test no tiene sentido ofrecer saltarla: la tarjeta no aparece. */}
      {lesson.status !== 'completed' && !fin && !segmentTitle && test.available ? (
        <Tarjeta
          titulo="¿Ya sabes esto?"
          texto="Haz el test antes de ver la lección. Si lo apruebas, la lección cuenta como hecha y te la saltas."
          boton="Hacer el test para saltarla"
          iconoBoton="forward"
          onPress={() => abrirTest('before_video')}
          variante="secundario"
          cargando={accion.ocupado === 'before_video'}
        />
      ) : null}

      <Grupo titulo="Apartados">
        {sections.map((apartado, i) => (
          <Fila
            key={apartado.id}
            izquierda={<Text style={estilos.minuto}>{secondsToMMSS(apartado.positionSeconds)}</Text>}
            titulo={apartado.title}
            onPress={() => saltarA(apartado.positionSeconds)}
            ultima={i === sections.length - 1}
          />
        ))}
      </Grupo>

    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  zonaVideo: { paddingHorizontal: medidas.hueco, paddingTop: 4, paddingBottom: 10 },
  zonaCompleta: { ...StyleSheet.absoluteFill, zIndex: 30, elevation: 30, backgroundColor: '#000' },
  video: { borderRadius: medidas.radio, overflow: 'hidden', backgroundColor: colores.oscuro },
  videoCompleto: { flex: 1, borderRadius: 0 },
  cabeceraLeccion: { gap: 4, marginTop: 2 },
  titulo: { ...letra.titulo, color: colores.texto },
  detalle: { ...letra.cuerpo, color: colores.textoSuave },
  filaEstado: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  accesos: { flexDirection: 'row', gap: 10, marginVertical: 2 },
  minuto: {
    width: 48,
    fontSize: 14,
    fontWeight: '700',
    color: colores.primarioTexto,
    fontVariant: ['tabular-nums'],
  },
});
