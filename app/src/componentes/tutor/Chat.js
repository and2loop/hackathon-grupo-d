import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LIMITE_MENSAJES_DIA, LIMITE_PREGUNTA } from '../../../../src/tutor/index.js';
import { COURSE_ID, course, findLesson, secondsToMMSS } from '../../catalogo.js';
import { irALeccion } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas } from '../../tema.js';
import { Cargando, ErrorConReintento } from '../Estados.js';
import { useCarga } from '../useCarga.js';
import { tramoDe } from '../repaso/util.js';

/** Aviso de privacidad (SPEC §6). Texto elegido por Andrés. */
const AVISO = 'El tutor digital no sabe quién eres.';

const PRIMERA_LECCION = course.modules[0].lessons[0].id;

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

  if (inicio.cargando && !inicio.datos) return <Cargando texto="Abriendo el tutor…" />;
  if (inicio.error) return <ErrorConReintento error={inicio.error} onReintentar={inicio.recargar} />;

  const datosLeccion = leccion ? findLesson(leccion) : null;
  const tramo = tramoDe(segmentId);
  const tramoDeEstaLeccion = tramo && tramo.lesson.id === leccion ? tramo.segment : null;
  const largo = texto.trim().length;
  const demasiadoLarga = largo > LIMITE_PREGUNTA;
  const sinCuota = uso?.remaining === 0;

  async function enviar() {
    const pregunta = texto.trim();
    if (!pregunta || pendiente || demasiadoLarga) return;
    setPendiente(pregunta);
    setTexto('');
    setError(null);
    try {
      const respuesta = await servicios.tutor.ask(studentId, { lessonId: leccion, question: pregunta });
      setMensajes(respuesta.messages);
      setUso(respuesta.usage);
    } catch (fallo) {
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lección del tutor: ${leccion} ${datosLeccion?.title ?? ''}. Cambiar`}
        onPress={() => setEligiendo(true)}
        style={({ pressed }) => [estilos.contexto, pressed && { opacity: 0.7 }]}
      >
        <View style={estilos.avatarTutor}><Text style={estilos.avatarTutorTexto}>T</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={estilos.contextoTitulo} numberOfLines={1}>{leccion} {datosLeccion?.title}</Text>
          <Text style={estilos.contextoDetalle} numberOfLines={2}>
            {tramoDeEstaLeccion
              ? `Sobre: ${tramoDeEstaLeccion.title} (${secondsToMMSS(tramoDeEstaLeccion.start)})`
              : 'Responde solo sobre esta lección'}
          </Text>
        </View>
        <Text style={estilos.cambiar}>Cambiar</Text>
      </Pressable>

      <ScrollView
        ref={desplazable}
        style={{ flex: 1 }}
        contentContainerStyle={estilos.lista}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => desplazable.current?.scrollToEnd({ animated: true })}
      >
        {mensajes.length === 0 && !pendiente ? (
          <View style={estilos.vacio}>
            <Text style={estilos.vacioTitulo}>Pregunta lo que no te haya quedado claro</Text>
            <Text style={estilos.vacioTexto}>
              El tutor te contesta con el trozo del vídeo que lo explica, para que lo vuelvas a ver.
            </Text>
          </View>
        ) : null}
        {mensajes.map((mensaje, i) => (
          <Mensaje
            key={i}
            mensaje={mensaje}
            inicialesAlumno={iniciales(sesion?.nombre)}
            onCita={abrirCita}
          />
        ))}
        {pendiente ? (
          <>
            <Mensaje mensaje={{ role: 'user', text: pendiente }} inicialesAlumno={iniciales(sesion?.nombre)} />
            <Mensaje mensaje={{ role: 'assistant', text: 'Buscando en la lección…' }} escribiendo />
          </>
        ) : null}
      </ScrollView>

      {error ? <Text style={estilos.error} accessibilityLiveRegion="polite">{mensajeDeError(error)}</Text> : null}

      <Text style={estilos.nota}>
        {AVISO}{' '}
        {uso ? `Te quedan ${uso.remaining} preguntas hoy.` : `Hasta ${LIMITE_MENSAJES_DIA} preguntas al día.`}
      </Text>

      <View style={estilos.barra}>
        <TextInput
          style={estilos.entrada}
          value={texto}
          onChangeText={setTexto}
          placeholder={sinCuota ? 'Vuelve mañana para preguntar más' : 'Escribe tu duda…'}
          placeholderTextColor={colores.textoSuave}
          editable={!sinCuota}
          multiline
          maxLength={LIMITE_PREGUNTA + 50}
          accessibilityLabel="Tu pregunta al tutor"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar"
          disabled={!largo || demasiadoLarga || Boolean(pendiente) || sinCuota}
          onPress={enviar}
          style={({ pressed }) => [
            estilos.enviar,
            (!largo || demasiadoLarga || pendiente || sinCuota) && { opacity: 0.4 },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={estilos.enviarTexto}>↑</Text>
        </Pressable>
      </View>
      {largo > LIMITE_PREGUNTA - 100 ? (
        <Text style={[estilos.contador, demasiadoLarga && { color: colores.error }]}>
          {largo}/{LIMITE_PREGUNTA}{demasiadoLarga ? ' · Acorta la pregunta' : ''}
        </Text>
      ) : null}

      <SelectorDeLeccion
        visible={eligiendo}
        actual={leccion}
        onElegir={(id) => { setLeccion(id); setEligiendo(false); }}
        onCerrar={() => setEligiendo(false)}
      />
    </View>
  );
}

/** Una fila de la conversación: círculo, «Tutor» o «Tú», el texto y los «Ver MM:SS». */
function Mensaje({ mensaje, inicialesAlumno, onCita, escribiendo = false }) {
  const esTutor = mensaje.role === 'assistant';
  return (
    <View style={estilos.mensaje}>
      <View style={esTutor ? estilos.avatarTutor : estilos.avatarAlumno}>
        <Text style={esTutor ? estilos.avatarTutorTexto : estilos.avatarAlumnoTexto}>
          {esTutor ? 'T' : inicialesAlumno}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={estilos.autor}>{esTutor ? 'Tutor' : 'Tú'}</Text>
        <Text style={[estilos.texto, escribiendo && { color: colores.textoSuave, fontStyle: 'italic' }]}>
          {mensaje.text}
        </Text>
        {esTutor && mensaje.citations?.length ? (
          <View style={estilos.citas}>
            {mensaje.citations.map((cita) => (
              <Pressable
                key={`${cita.segmentId}-${cita.seconds}`}
                accessibilityRole="button"
                onPress={() => onCita?.(cita)}
                style={({ pressed }) => [estilos.cita, pressed && { opacity: 0.7 }]}
              >
                <Text style={estilos.citaTexto}>▶ {cita.label} en el vídeo</Text>
              </Pressable>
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
          <Pressable accessibilityRole="button" onPress={onCerrar} hitSlop={10} style={{ padding: 6 }}>
            <Text style={estilos.cambiar}>Cerrar</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: medidas.hueco, gap: 16 }}>
          {course.modules.map((modulo) => (
            <View key={modulo.id} style={{ gap: 6 }}>
              <Text style={estilos.modalModulo}>{modulo.id}. {modulo.title.toUpperCase()}</Text>
              <View style={estilos.modalGrupo}>
                {modulo.lessons.map((l, i) => (
                  <Pressable
                    key={l.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: l.id === actual }}
                    onPress={() => onElegir(l.id)}
                    style={[estilos.modalFila, i < modulo.lessons.length - 1 && estilos.separador]}
                  >
                    <Text style={estilos.modalLeccion}>{l.id} {l.title}</Text>
                    {l.id === actual ? <Text style={estilos.marca}>✓</Text> : null}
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
    minHeight: 60,
    padding: 12,
    marginHorizontal: medidas.hueco,
    borderRadius: medidas.radio,
    backgroundColor: colores.superficie,
  },
  contextoTitulo: { fontSize: 15, fontWeight: '700', color: colores.texto },
  contextoDetalle: { fontSize: 13, color: colores.textoSuave },
  cambiar: { fontSize: 15, fontWeight: '600', color: colores.texto, textDecorationLine: 'underline' },
  lista: { paddingHorizontal: medidas.hueco, paddingVertical: 8 },
  vacio: { padding: 24, gap: 8, alignItems: 'center' },
  vacioTitulo: { ...letra.subtitulo, color: colores.texto, textAlign: 'center' },
  vacioTexto: { ...letra.cuerpo, color: colores.textoSuave, textAlign: 'center' },
  mensaje: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.linea,
  },
  avatarTutor: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTutorTexto: { fontWeight: '800', color: colores.sobrePrimario },
  avatarAlumno: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.secundario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarAlumnoTexto: { fontWeight: '800', fontSize: 13, color: colores.sobreSecundario },
  autor: { fontSize: 15, fontWeight: '700', color: colores.texto },
  texto: { fontSize: 16, lineHeight: 22, color: colores.texto },
  citas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  cita: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colores.oscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  citaTexto: { fontSize: 14, fontWeight: '700', color: colores.primario },
  error: { ...letra.cuerpo, color: colores.error, paddingHorizontal: medidas.hueco, paddingBottom: 4 },
  nota: { fontSize: 12, color: colores.textoSuave, textAlign: 'center', paddingHorizontal: medidas.hueco, paddingVertical: 6 },
  barra: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: medidas.hueco,
    paddingBottom: 10,
  },
  entrada: {
    flex: 1,
    minHeight: medidas.toque,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 13,
    borderRadius: 24,
    backgroundColor: colores.superficie,
    fontSize: 16,
    color: colores.texto,
  },
  enviar: {
    width: medidas.toque,
    height: medidas.toque,
    borderRadius: medidas.toque / 2,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enviarTexto: { fontSize: 22, fontWeight: '800', color: colores.sobrePrimario },
  contador: { fontSize: 12, color: colores.textoSuave, textAlign: 'right', paddingHorizontal: medidas.hueco, paddingBottom: 6 },
  modalCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: medidas.hueco,
    paddingTop: 12,
  },
  modalTitulo: { ...letra.titulo, color: colores.texto },
  modalModulo: { fontSize: 13, color: colores.textoSuave, marginLeft: 16 },
  modalGrupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  modalFila: { minHeight: medidas.toque, flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 8 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.linea },
  modalLeccion: { flex: 1, fontSize: 16, color: colores.texto },
  marca: { fontSize: 18, fontWeight: '800', color: colores.texto },
});
