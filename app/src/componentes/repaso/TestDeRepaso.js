import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { abrirDestino } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Boton } from '../Boton.js';
import { Icono } from '../Icono.js';
import { Aviso } from '../Piezas.js';
import { BarraProgreso, TarjetaPregunta } from '../test/TarjetaPregunta.js';
import { listaDeLecciones } from './util.js';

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
    const perfecto = falladas.length === 0;
    return (
      <View style={{ gap: 12 }}>
        <View style={[estilos.tarjeta, sombras.tarjeta, { alignItems: 'center' }, perfecto && estilos.tarjetaBien]}>
          <View style={[estilos.notaIcono, perfecto ? estilos.notaIconoBien : estilos.notaIconoCasi]}>
            <Icono nombre={perfecto ? 'trophy' : 'target'} tamano={24} color={perfecto ? colores.sobrePrimario : colores.texto} />
          </View>
          <Text style={estilos.meta}>Repaso de {listaDeLecciones(sesionTest.lessonIds)}</Text>
          <Text style={estilos.nota}>{correct}/{total}</Text>
          <Text style={estilos.porcentaje}>{percentage} % de aciertos</Text>
          <Text style={[estilos.meta, { textAlign: 'center', lineHeight: 19 }]}>
            {perfecto
              ? 'Sin fallos. ¡Muy bien!'
              : 'Repasa en el vídeo lo que fallaste. Lo tienes también en «Tests anteriores».'}
          </Text>
        </View>
        {falladas.map((p) => (
          <View key={p.id} style={[estilos.fallo, sombras.tarjeta]}>
            <Text style={estilos.falloTexto} numberOfLines={3}>{p.prompt}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => verEnElVideo(p.id)}
              style={({ pressed }) => [estilos.enlace, pressed && { opacity: 0.75 }]}
            >
              <Icono nombre="play" tamano={12} color={colores.primario} />
              <Text style={estilos.enlaceTexto}>{correcciones.get(p.id).reviewLabel}</Text>
            </Pressable>
          </View>
        ))}
        {error ? <Aviso tono="rojo" icono="alert" texto={error.message} /> : null}
        <Boton titulo="Hacer otro test" icono="spark" onPress={onSalir} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.cabecera}>
        <Text style={estilos.meta} numberOfLines={1}>Repaso de {listaDeLecciones(sesionTest.lessonIds)}</Text>
        <Pressable accessibilityRole="button" onPress={onSalir} hitSlop={10} style={estilos.salirBtn}>
          <Icono nombre="x" tamano={15} color={colores.textoSuave} grosor={2.3} />
          <Text style={estilos.salir}>Salir</Text>
        </Pressable>
      </View>

      <BarraProgreso hechas={indice + (correccion ? 1 : 0)} total={preguntas.length} />

      {correccion && !correccion.correct ? (
        <Aviso
          tono="rojo"
          icono="play"
          texto={`Incorrecta. Repasa el vídeo desde el ${minuto(correccion.reviewLabel)}.${correccion.explanation ? ` ${correccion.explanation}` : ''}`}
        />
      ) : null}
      {correccion?.correct ? (
        <Aviso
          tono="verde"
          icono="checkCircle"
          texto={`¡Correcta!${correccion.explanation ? ` ${correccion.explanation}` : ''}`}
        />
      ) : null}

      <TarjetaPregunta
        numero={indice + 1}
        total={preguntas.length}
        pregunta={pregunta}
        correccion={correccion}
        onElegir={responder}
        ocupado={ocupado}
      />

      {error ? <Aviso tono="rojo" icono="alert" texto={error.message} /> : null}

      {correccion ? (
        <View style={estilos.botones}>
          {!correccion.correct ? (
            <View style={{ flex: 1 }}>
              <Boton
                titulo={correccion.reviewLabel}
                icono="play"
                variante="secundario"
                compacto
                onPress={() => verEnElVideo(pregunta.id)}
              />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            {ultima
              ? <Boton titulo="Ver nota" icono="check" cargando={ocupado} onPress={terminar} />
              : <Boton titulo="Siguiente" icono="arrowRight" onPress={() => setIndice((n) => n + 1)} />}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  salirBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 6 },
  salir: { fontSize: 14, fontWeight: '600', color: colores.textoSuave },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 20, gap: 8 },
  tarjetaBien: { borderWidth: 1.5, borderColor: colores.primario },
  notaIcono: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  notaIconoBien: { backgroundColor: colores.primario },
  notaIconoCasi: { backgroundColor: colores.fondo },
  meta: { ...letra.pequena, color: colores.textoSuave },
  botones: { flexDirection: 'row', gap: 10 },
  nota: { fontSize: 44, fontWeight: '800', color: colores.texto, fontVariant: ['tabular-nums'] },
  porcentaje: { ...letra.subtitulo, color: colores.texto },
  fallo: {
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  falloTexto: { flex: 1, fontSize: 14, color: colores.texto, lineHeight: 19 },
  enlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: colores.oscuro,
  },
  enlaceTexto: { fontSize: 13, fontWeight: '700', color: colores.primario, fontVariant: ['tabular-nums'] },
});
