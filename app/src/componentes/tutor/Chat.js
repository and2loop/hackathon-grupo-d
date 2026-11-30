import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIMITE_MENSAJES_DIA, LIMITE_PREGUNTA } from '../../../../src/tutor/index.js';
import { COURSE_ID, course, findLesson, secondsToMMSS } from '../../catalogo.js';
import { irALeccion } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Cargando, ErrorConReintento } from '../Estados.js';
import { vibrar } from '../../haptica.js';
import { Icono } from '../Icono.js';
import { useEspacioIsla, useTecladoAbierto } from '../Isla.js';
import { Aparecer, NATIVO, Pulsable } from '../movimiento.js';
import { useCarga } from '../useCarga.js';
import { tramoDe } from '../repaso/util.js';

const PRIMERA_LECCION = course.modules[0].lessons[0].id;

/**
 * Hasta 3 preguntas de ejemplo para el chat vacío, sacadas de los apartados de la lección.
 * Se saltan los ejemplos y ejercicios: preguntar por un concepto da mejores respuestas.
 * @param {string|null} lessonId
 * @returns {string[]}
 */
export function sugerencias(lessonId) {
  const leccion = lessonId ? findLesson(lessonId) : null;
  if (!leccion) return [];
  const apartados = leccion.sections
    .map((apartado) => apartado.title)
    .filter((titulo) => !/^(ejemplo|ejercicio)/i.test(titulo));
  return apartados.slice(0, 3).map((titulo) => `Explícame «${titulo}»`);
}

/** Tres puntos que laten mientras el tutor busca la respuesta. */
function PuntosEscribiendo() {
  const valores = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const animaciones = valores.map((valor, i) => Animated.loop(
      Animated.sequence([
        Animated.delay(i * 160),
        Animated.timing(valor, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }),
        Animated.timing(valor, { toValue: 0.3, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: NATIVO }),
        Animated.delay((2 - i) * 160),
      ]),
    ));
    animaciones.forEach((a) => a.start());
    return () => animaciones.forEach((a) => a.stop());
  }, [valores]);
  return (
    <View style={estilos.puntos} accessible accessibilityLabel="El tutor está buscando la respuesta">
      {valores.map((valor, i) => (
        <Animated.View
          key={i}
          style={[estilos.punto, {
            opacity: valor,
            transform: [{ translateY: valor.interpolate({ inputRange: [0.3, 1], outputRange: [0, -3] }) }],
          }]}
        />
      ))}
    </View>
  );
}

/** Iniciales del nombre visible, para el círculo de «Tú». */
function iniciales(nombre) {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'Tú';
  return partes.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Mensaje en español para cada error del tutor. */
function mensajeDeError(error) {
  if (error?.code === 'TUTOR_LIMIT') {
    return `Has llegado al límite de ${LIMITE_MENSAJES_DIA} preguntas de hoy. Vuelve mañana.`;
  }
  return error?.message ?? 'No se ha podido contactar con el tutor. Inténtalo de nuevo.';
}

/**
 * Chat con el tutor digital (mockup 7, layout 3 · Conversación). Lo usan la pestaña Repaso y la
 * pantalla /tutor. La pregunta va siempre sobre una lección: `lessonId` si llega; si no, la que
 * sigue el alumno; si no hay, la primera del curso. Se puede cambiar con el selector.
 * @param {{lessonId?: string, segmentId?: string, activo?: boolean}} props
 */
export function Chat({ lessonId: lessonIdPedido, segmentId, activo = true }) {
  const { servicios, studentId, sesion } = useSesion();
  const router = useRouter();
  const isla = useEspacioIsla();
  const teclado = useTecladoAbierto();
  const insets = useSafeAreaInsets();
  const desplazable = useRef(null);

  const [mensajes, setMensajes] = useState([]);
  const [leccion, setLeccion] = useState(null);
  const [texto, setTexto] = useState('');
  const [pendiente, setPendiente] = useState(null);
  const [error, setError] = useState(null);
  const [uso, setUso] = useState(null);
  const [eligiendo, setEligiendo] = useState(false);

  const inicio = useCarga(async () => {
    const historial = await servicios.tutor.history(studentId);
    let elegida = lessonIdPedido && findLesson(lessonIdPedido) ? lessonIdPedido : null;
    if (!elegida) {
      try {
        elegida = (await servicios.courses.getResumeTarget(studentId, COURSE_ID, 'video'))?.lessonId ?? null;
      } catch {
        // Sin progreso disponible, se pregunta sobre la primera lección.
      }
    }
    return { historial, lessonId: elegida ?? PRIMERA_LECCION };
  }, [studentId, lessonIdPedido]);

  useEffect(() => {
    if (!inicio.datos) return;
    setMensajes(inicio.datos.historial);
    setLeccion(inicio.datos.lessonId);
  }, [inicio.datos]);

  // La conversación puede haber cambiado en la otra pantalla del tutor: se relee al volver.
  const releer = useCallback(() => {
    if (!activo || pendiente || !inicio.datos) return;
    servicios.tutor.history(studentId).then(setMensajes).catch(() => {});
  }, [activo, pendiente, inicio.datos, servicios, studentId]);
  useFocusEffect(releer);

  if (inicio.cargando && !inicio.datos) return <View style={{ paddingHorizontal: medidas.hueco }}><Cargando forma="chat" texto="Abriendo el tutor…" /></View>;
  if (inicio.error) return <ErrorConReintento error={inicio.error} onReintentar={inicio.recargar} />;

  const datosLeccion = leccion ? findLesson(leccion) : null;
  const tramo = tramoDe(segmentId);
  const tramoDeEstaLeccion = tramo && tramo.lesson.id === leccion ? tramo.segment : null;
  const largo = texto.trim().length;
  const demasiadoLarga = largo > LIMITE_PREGUNTA;
  const sinCuota = uso?.remaining === 0;
  const puedeEnviar = largo > 0 && !demasiadoLarga && !pendiente && !sinCuota;
  const margenAbajo = teclado ? 8 : (isla > 0 ? isla + 10 : Math.max(insets.bottom, 12) + 8);

  async function enviar(propuesta) {
    const pregunta = (typeof propuesta === 'string' ? propuesta : texto).trim();
    if (!pregunta || pendiente || pregunta.length > LIMITE_PREGUNTA || sinCuota) return;
    vibrar('toque');
    setPendiente(pregunta);
    setTexto('');
    setError(null);
    try {
      const respuesta = await servicios.tutor.ask(studentId, { lessonId: leccion, question: pregunta });
      setMensajes(respuesta.messages);
      setUso(respuesta.usage);
    } catch (fallo) {
      vibrar('error');
      setError(fallo);
      setTexto(pregunta);
      if (fallo?.code === 'TUTOR_LIMIT') setUso({ used: LIMITE_MENSAJES_DIA, limit: LIMITE_MENSAJES_DIA, remaining: 0 });
    } finally {
      setPendiente(null);
    }
  }

  function abrirCita(cita) {
    const destino = tramoDe(cita.segmentId);
    irALeccion(router, {
      lessonId: destino?.lesson.id ?? leccion,
      positionSeconds: cita.seconds,
      segmentTitle: destino?.segment.title,
    });
  }

  return (
    <View style={{ flex: 1 }}>
      <Pulsable
        accessibilityRole="button"
        accessibilityLabel={`Lección del tutor: ${leccion} ${datosLeccion?.title ?? ''}. Cambiar`}
        onPress={() => setEligiendo(true)}
        escala={0.98}
        style={[estilos.contexto, sombras.tarjeta]}
      >
        <View style={estilos.avatarTutor}><Text style={estilos.avatarTutorTexto}>T</Text></View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={estilos.contextoTitulo} numberOfLines={1}>{leccion} {datosLeccion?.title}</Text>
          <Text style={estilos.contextoDetalle} numberOfLines={2}>
            {tramoDeEstaLeccion
              ? `Sobre: ${tramoDeEstaLeccion.title} (${secondsToMMSS(tramoDeEstaLeccion.start)})`
              : 'Responde solo sobre esta lección'}
          </Text>
        </View>
        <View style={estilos.cambiarCaja}>
          <Text style={estilos.cambiar}>Cambiar</Text>
          <Icono nombre="chevDown" tamano={15} color={colores.primarioTexto} grosor={2.3} />
        </View>
      </Pulsable>

      <ScrollView
        ref={desplazable}
        style={{ flex: 1 }}
        contentContainerStyle={estilos.lista}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // Con conversación, baja al último mensaje; vacío, se queda arriba (las sugerencias se ven enteras).
        onContentSizeChange={() => {
          if (mensajes.length > 0 || pendiente) desplazable.current?.scrollToEnd({ animated: true });
        }}
      >
        {mensajes.length === 0 && !pendiente ? (
          <View style={[estilos.vacio, sombras.tarjeta]}>
            <View style={estilos.vacioIcono}>
              <Icono nombre="chat" tamano={24} color={colores.primarioTexto} grosor={2} />
            </View>
            <Text style={estilos.vacioTitulo}>Pregunta lo que no te haya quedado claro</Text>
            <Text style={estilos.vacioTexto}>Te contesta con el trozo del vídeo que lo explica.</Text>
            {sugerencias(leccion).length > 0 ? (
              <View style={estilos.sugerencias}>
                <Text style={estilos.sugerenciasTitulo}>Prueba con:</Text>
                {sugerencias(leccion).map((propuesta) => (
                  <Pulsable
                    key={propuesta}
                    accessibilityRole="button"
                    accessibilityLabel={`Preguntar: ${propuesta}`}
                    onPress={() => enviar(propuesta)}
                    haptica={false}
                    disabled={sinCuota}
                    escala={0.97}
                    style={estilos.sugerencia}
                  >
                    <Icono nombre="spark" tamano={15} color={colores.primarioTexto} grosor={2.2} />
                    <Text style={estilos.sugerenciaTexto} numberOfLines={2}>{propuesta}</Text>
                  </Pulsable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
        {mensajes.map((mensaje, i) => (
          <MensajeAnimado
            animar={i === mensajes.length - 1}
            key={i}
            mensaje={mensaje}
            inicialesAlumno={iniciales(sesion?.nombre)}
            onCita={abrirCita}
            ultimo={i === mensajes.length - 1 && !pendiente}
          />
        ))}
        {pendiente ? (
          <>
            <MensajeAnimado animar mensaje={{ role: 'user', text: pendiente }} inicialesAlumno={iniciales(sesion?.nombre)} />
            <MensajeAnimado animar mensaje={{ role: 'assistant', text: '' }} escribiendo ultimo />
          </>
        ) : null}
      </ScrollView>

      <View style={[estilos.pie, { paddingBottom: margenAbajo }]}>
        {error ? <Text style={estilos.error} accessibilityLiveRegion="polite">{mensajeDeError(error)}</Text> : null}

        <Text style={estilos.nota}>
          {uso ? `Te quedan ${uso.remaining} preguntas hoy.` : `Hasta ${LIMITE_MENSAJES_DIA} preguntas al día.`}
        </Text>

        <View style={[estilos.barra, sombras.tarjeta]}>
          <TextInput
            style={estilos.entrada}
            value={texto}
            onChangeText={setTexto}
            placeholder={sinCuota ? 'Vuelve mañana para preguntar más' : 'Pregunta sobre el curso…'}
            placeholderTextColor={colores.textoTenue}
            editable={!sinCuota}
            multiline
            numberOfLines={1}
            maxLength={LIMITE_PREGUNTA + 50}
            accessibilityLabel="Tu pregunta al tutor"
          />
          <Pulsable
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            disabled={!puedeEnviar}
            onPress={enviar}
            haptica={false}
            escala={0.88}
            hitSlop={4}
            style={[estilos.enviar, !puedeEnviar && { opacity: 0.35 }]}
          >
            <Icono nombre="send" tamano={18} color={colores.sobrePrimario} grosor={2.1} />
          </Pulsable>
        </View>
        {largo > LIMITE_PREGUNTA - 100 ? (
          <Text style={[estilos.contador, demasiadoLarga && { color: colores.error }]}>
            {largo}/{LIMITE_PREGUNTA}{demasiadoLarga ? ' · Acorta la pregunta' : ''}
          </Text>
        ) : null}
      </View>

      <SelectorDeLeccion
        visible={eligiendo}
        actual={leccion}
        onElegir={(id) => { setLeccion(id); setEligiendo(false); }}
        onCerrar={() => setEligiendo(false)}
      />
    </View>
  );
}

/** Mensaje que entra con un fundido corto (solo los nuevos, no todo el historial). */
function MensajeAnimado({ animar = false, ...props }) {
  if (!animar) return <Mensaje {...props} />;
  return <Aparecer><Mensaje {...props} /></Aparecer>;
}

/** Una fila de la conversación (mockup 7, layout 3 · Conversación): círculo, «Tutor» o «Tú», texto y citas. */
function Mensaje({ mensaje, inicialesAlumno, onCita, escribiendo = false, ultimo = false }) {
  const esTutor = mensaje.role === 'assistant';
  return (
    <View style={[estilos.mensaje, !ultimo && estilos.mensajeSeparador]}>
      <View style={esTutor ? estilos.avatarTutor : estilos.avatarAlumno}>
        <Text style={esTutor ? estilos.avatarTutorTexto : estilos.avatarAlumnoTexto}>
          {esTutor ? 'T' : inicialesAlumno}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={estilos.autor}>{esTutor ? 'Tutor' : 'Tú'}</Text>
        {escribiendo ? <PuntosEscribiendo /> : <Text style={estilos.texto}>{mensaje.text}</Text>}
        {esTutor && mensaje.citations?.length ? (
          <View style={estilos.citas}>
            {mensaje.citations.map((cita) => (
              <Pulsable
                key={`${cita.segmentId}-${cita.seconds}`}
                accessibilityRole="button"
                onPress={() => onCita?.(cita)}
                escala={0.95}
                style={[estilos.cita, sombras.tarjeta]}
              >
                <Icono nombre="play" tamano={13} color={colores.primarioTexto} />
                <Text style={estilos.citaTexto}>{cita.label} en el vídeo</Text>
              </Pulsable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Lista de lecciones del curso, por módulo, para cambiar el tema del tutor. */
function SelectorDeLeccion({ visible, actual, onElegir, onCerrar }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }} edges={['top', 'bottom']}>
        <View style={estilos.modalCabecera}>
          <Text style={estilos.modalTitulo}>¿Sobre qué lección?</Text>
          <Pressable accessibilityRole="button" onPress={onCerrar} hitSlop={10} style={estilos.modalCerrar}>
            <Icono nombre="x" tamano={20} color={colores.texto} grosor={2.2} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: medidas.hueco, gap: 16 }}>
          {course.modules.map((modulo) => (
            <View key={modulo.id} style={{ gap: 6 }}>
              <Text style={estilos.modalModulo}>{modulo.id}. {modulo.title.toUpperCase()}</Text>
              <View style={[estilos.modalGrupo, sombras.tarjeta]}>
                {modulo.lessons.map((l, i) => (
                  <Pressable
                    key={l.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: l.id === actual }}
                    onPress={() => onElegir(l.id)}
                    style={[estilos.modalFila, i < modulo.lessons.length - 1 && estilos.separador]}
                  >
                    <Text style={[estilos.modalLeccion, l.id === actual && { fontWeight: '700', color: colores.primarioTexto }]}>
                      {l.id} {l.title}
                    </Text>
                    {l.id === actual ? <Icono nombre="check" tamano={18} color={colores.primarioTexto} grosor={2.5} /> : null}
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  contexto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 62,
    padding: 12,
    marginHorizontal: medidas.hueco,
    marginBottom: 4,
    borderRadius: medidas.radio,
    backgroundColor: colores.superficie,
  },
  contextoTitulo: { fontSize: 15, fontWeight: '700', color: colores.texto },
  contextoDetalle: { fontSize: 13, color: colores.textoSuave, lineHeight: 17 },
  cambiarCaja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: colores.primarioSuave,
  },
  cambiar: { fontSize: 13, fontWeight: '700', color: colores.primarioTexto },
  lista: { paddingHorizontal: medidas.hueco, paddingVertical: 8 },
  vacio: {
    marginTop: 12,
    padding: 22,
    gap: 8,
    alignItems: 'center',
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
  },
  vacioIcono: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  vacioTitulo: { ...letra.subtitulo, color: colores.texto, textAlign: 'center' },
  vacioTexto: { ...letra.cuerpo, color: colores.textoSuave, textAlign: 'center', lineHeight: 21 },
  mensaje: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
  },
  mensajeSeparador: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D8D8DE',
  },
  avatarTutor: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTutorTexto: { fontSize: 14, fontWeight: '800', color: colores.sobrePrimario },
  avatarAlumno: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.oscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarAlumnoTexto: { fontWeight: '800', fontSize: 12, color: '#FFFFFF' },
  autor: { fontSize: 14, fontWeight: '700', color: colores.texto },
  texto: { fontSize: 15, lineHeight: 22, color: colores.texto },
  citas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  cita: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: colores.superficie,
    borderWidth: 1.5,
    borderColor: colores.linea,
  },
  citaTexto: { fontSize: 13, fontWeight: '700', color: colores.texto, fontVariant: ['tabular-nums'] },
  pie: { paddingHorizontal: medidas.hueco, paddingTop: 4, gap: 6 },
  error: { ...letra.pequena, fontWeight: '600', color: colores.error, textAlign: 'center' },
  nota: { fontSize: 12, lineHeight: 16, color: colores.textoSuave, textAlign: 'center' },
  puntos: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 22 },
  punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: colores.textoTenue },
  sugerencias: { alignSelf: 'stretch', gap: 8, marginTop: 8 },
  sugerenciasTitulo: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: colores.textoTenue, textTransform: 'uppercase', letterSpacing: 0.4 },
  sugerencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colores.primarioSuave,
  },
  sugerenciaTexto: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '600', color: colores.texto },
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 28,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  entrada: {
    flex: 1,
    minHeight: 36,
    maxHeight: 110,
    paddingVertical: 6,
    fontSize: 15,
    color: colores.texto,
  },
  enviar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contador: { fontSize: 12, color: colores.textoSuave, textAlign: 'right' },
  modalCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: medidas.hueco,
    paddingTop: 14,
    paddingBottom: 6,
  },
  modalTitulo: { ...letra.titulo, color: colores.texto },
  modalCerrar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalModulo: { fontSize: 12, fontWeight: '700', color: colores.textoSuave, marginLeft: 14, letterSpacing: 0.4 },
  modalGrupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  modalFila: { minHeight: medidas.toque, flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 8 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  modalLeccion: { flex: 1, fontSize: 15, color: colores.texto },
});
