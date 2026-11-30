import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { abrirDestino } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas } from '../../tema.js';
import { Boton } from '../Boton.js';
import { listaDeLecciones } from './util.js';

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** «Ver 03:12» → «03:12». */
const minuto = (reviewLabel) => reviewLabel?.replace(/^Ver\s+/, '') ?? '';

/**
 * Hacer un test de repaso: una tarjeta por pregunta (como el test de la lección, layout «Tarjeta»),
 * la corrección y, si falla, «Ver MM:SS». Al final guarda el intento y enseña la nota.
 * El estado vive aquí: al volver del vídeo, el test sigue donde estaba.
 * @param {{sesionTest: any, onSalir: () => void, onGuardado?: () => void}} props
 */
export function TestDeRepaso({ sesionTest, onSalir, onGuardado }) {
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const [indice, setIndice] = useState(0);
  const [correcciones, setCorrecciones] = useState(() => new Map());
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const [resultado, setResultado] = useState(null);

  const preguntas = sesionTest.questions;
  const pregunta = preguntas[indice];
  const correccion = pregunta ? correcciones.get(pregunta.id) : undefined;
  const ultima = indice === preguntas.length - 1;

  async function responder(optionIndex) {
    if (correccion || ocupado) return;
    setOcupado(true);
    setError(null);
    try {
      const nueva = await servicios.repaso.answerReview(studentId, sesionTest, pregunta.id, optionIndex);
      setCorrecciones((previas) => new Map(previas).set(pregunta.id, nueva));
    } catch (fallo) {
      setError(fallo);
    } finally {
      setOcupado(false);
    }
  }

  async function verEnElVideo(questionId) {
    try {
      abrirDestino(router, await servicios.repaso.reviewQuestion(studentId, sesionTest, questionId));
    } catch (fallo) {
      setError(fallo);
    }
  }

  async function terminar() {
    setOcupado(true);
    setError(null);
    try {
      setResultado(await servicios.repaso.submitReview(studentId, sesionTest));
      onGuardado?.();
    } catch (fallo) {
      setError(fallo);
    } finally {
      setOcupado(false);
    }
  }

  if (resultado) {
    const { correct, total, percentage } = resultado.score;
    const falladas = preguntas.filter((p) => correcciones.get(p.id)?.correct === false);
    return (
      <View style={{ gap: 12 }}>
        <View style={[estilos.tarjeta, { alignItems: 'center' }]}>
          <Text style={estilos.meta}>Repaso de {listaDeLecciones(sesionTest.lessonIds)}</Text>
          <Text style={estilos.nota}>{correct}/{total}</Text>
          <Text style={estilos.porcentaje}>{percentage} % de aciertos</Text>
          <Text style={[estilos.meta, { textAlign: 'center' }]}>
            {falladas.length === 0
              ? 'Sin fallos. ¡Muy bien!'
              : 'Repasa en el vídeo lo que fallaste. Lo tienes también en «Tests anteriores».'}
          </Text>
        </View>
        {falladas.map((p) => (
          <View key={p.id} style={estilos.fallo}>
            <Text style={estilos.falloTexto} numberOfLines={3}>{p.prompt}</Text>
            <Pressable accessibilityRole="button" onPress={() => verEnElVideo(p.id)} style={estilos.enlace}>
              <Text style={estilos.enlaceTexto}>▶ {correcciones.get(p.id).reviewLabel}</Text>
            </Pressable>
          </View>
        ))}
        {error ? <Text style={estilos.error}>{error.message}</Text> : null}
        <Boton titulo="Hacer otro test" onPress={onSalir} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.cabecera}>
        <Text style={estilos.meta}>Repaso de {listaDeLecciones(sesionTest.lessonIds)}</Text>
        <Pressable accessibilityRole="button" onPress={onSalir} hitSlop={10} style={{ padding: 4 }}>
          <Text style={estilos.salir}>Salir</Text>
        </Pressable>
      </View>

      <View style={estilos.progreso}>
        <View style={[estilos.barra, { width: `${((indice + (correccion ? 1 : 0)) * 100) / preguntas.length}%` }]} />
      </View>

      {correccion && !correccion.correct ? (
        <View style={estilos.aviso}>
          <Text style={estilos.avisoTexto}>Incorrecta. Repasa el vídeo desde el {minuto(correccion.reviewLabel)}.</Text>
        </View>
      ) : null}
      {correccion?.correct ? (
        <View style={[estilos.aviso, estilos.avisoBien]}>
          <Text style={[estilos.avisoTexto, { color: colores.texto }]}>¡Correcta!</Text>
        </View>
      ) : null}

      <View style={estilos.tarjeta}>
        <Text style={estilos.meta}>Pregunta {indice + 1} de {preguntas.length}</Text>
        <Text style={estilos.enunciado}>{pregunta.prompt}</Text>
        <View style={{ gap: 8 }}>
          {pregunta.options.map((opcion, i) => {
            const bien = correccion && i === correccion.correctOptionIndex;
            const mal = correccion && !correccion.correct && i === correccion.optionIndex;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ disabled: Boolean(correccion), selected: correccion?.optionIndex === i }}
                disabled={Boolean(correccion) || ocupado}
                onPress={() => responder(i)}
                style={({ pressed }) => [
                  estilos.opcion,
                  bien && estilos.opcionBien,
                  mal && estilos.opcionMal,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[estilos.letra, bien && estilos.letraBien, mal && estilos.letraMal]}>{LETRAS[i]}</Text>
                <Text style={estilos.opcionTexto}>{opcion}</Text>
              </Pressable>
            );
          })}
        </View>
        {correccion?.explanation ? <Text style={estilos.explicacion}>{correccion.explanation}</Text> : null}
      </View>

      {error ? <Text style={estilos.error}>{error.message}</Text> : null}

      {correccion ? (
        <View style={estilos.botones}>
          {!correccion.correct ? (
            <View style={{ flex: 1 }}>
              <Boton titulo={correccion.reviewLabel} variante="secundario" onPress={() => verEnElVideo(pregunta.id)} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            {ultima
              ? <Boton titulo="Ver nota" cargando={ocupado} onPress={terminar} />
              : <Boton titulo="Siguiente" onPress={() => setIndice((n) => n + 1)} />}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  salir: { fontSize: 15, fontWeight: '600', color: colores.textoSuave },
  progreso: { height: 6, borderRadius: 3, backgroundColor: colores.linea, overflow: 'hidden' },
  barra: { height: 6, backgroundColor: colores.primario },
  aviso: { borderRadius: medidas.radioBoton, padding: 12, backgroundColor: '#FFE5E3' },
  avisoBien: { backgroundColor: '#DDF7E5' },
  avisoTexto: { ...letra.cuerpo, fontWeight: '600', color: '#B3261E' },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: medidas.hueco, gap: 12 },
  meta: { ...letra.pequena, color: colores.textoSuave },
  enunciado: { fontSize: 20, fontWeight: '700', color: colores.texto },
  opcion: {
    minHeight: medidas.toque,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: medidas.radioBoton,
    borderWidth: 1.5,
    borderColor: colores.linea,
  },
  opcionBien: { borderColor: colores.acierto, backgroundColor: '#EAF9EE' },
  opcionMal: { borderColor: colores.error, backgroundColor: '#FFEDEB' },
  letra: {
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 28,
    fontWeight: '700',
    color: colores.texto,
    backgroundColor: colores.fondo,
    overflow: 'hidden',
  },
  letraBien: { backgroundColor: colores.acierto, color: '#FFFFFF' },
  letraMal: { backgroundColor: colores.error, color: '#FFFFFF' },
  opcionTexto: { flex: 1, fontSize: 16, color: colores.texto },
  explicacion: { ...letra.cuerpo, color: colores.textoSuave },
  botones: { flexDirection: 'row', gap: 10 },
  error: { ...letra.cuerpo, color: colores.error },
  nota: { fontSize: 48, fontWeight: '800', color: colores.texto },
  porcentaje: { ...letra.subtitulo, color: colores.texto },
  fallo: {
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  falloTexto: { flex: 1, fontSize: 15, color: colores.texto },
  enlace: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colores.oscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enlaceTexto: { fontSize: 14, fontWeight: '700', color: colores.primario },
});
