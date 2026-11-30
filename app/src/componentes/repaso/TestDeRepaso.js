import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { abrirDestino } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Boton } from '../Boton.js';
import { Icono } from '../Icono.js';
import { Aparecer, animarLayout } from '../movimiento.js';
import { Aviso } from '../Piezas.js';
import { Correccion, ListaFallos, NotaFinal, vibrarCorreccion } from '../test/Piezas.js';
import { BarraProgreso, TarjetaPregunta } from '../test/TarjetaPregunta.js';
import { listaDeLecciones } from './util.js';

/**
 * Hacer un test de repaso: una tarjeta por pregunta (como el test de la lección, layout «Tarjeta»),
 * la corrección y, si falla, «Ver MM:SS». Al final guarda el intento y enseña la nota.
 * El estado vive aquí: al volver del vídeo, el test sigue donde estaba.
 * @param {{sesionTest: any, onSalir: () => void, onGuardado?: () => void, onDesplazar?: (destino: 'arriba'|'abajo') => void}} props
 *   `onDesplazar`: baja a la corrección al responder y sube al pasar de pregunta.
 */
export function TestDeRepaso({ sesionTest, onSalir, onGuardado, onDesplazar }) {
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const [indice, setIndice] = useState(0);
  const [correcciones, setCorrecciones] = useState(() => new Map());
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [confirmandoSalida, setConfirmandoSalida] = useState(false);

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
      vibrarCorreccion(nueva);
      setCorrecciones((previas) => new Map(previas).set(pregunta.id, nueva));
      setTimeout(() => onDesplazar?.('abajo'), 80);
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

  /** Salir: si ya ha respondido algo, primero pregunta (se perderían las respuestas). */
  function pedirSalir() {
    if (correcciones.size === 0) {
      onSalir();
      return;
    }
    animarLayout();
    setConfirmandoSalida(true);
  }

  if (resultado) {
    const { correct, total, percentage } = resultado.score;
    const falladas = preguntas.filter((p) => correcciones.get(p.id)?.correct === false);
    const perfecto = falladas.length === 0;
    return (
      <View style={{ gap: 12 }}>
        <NotaFinal
          bien={perfecto}
          meta={`Repaso de ${listaDeLecciones(sesionTest.lessonIds)}`}
          cifra={`${correct} de ${total}`}
          detalle={`${percentage} % de aciertos`}
          texto={perfecto
            ? 'Sin fallos. ¡Muy bien!'
            : 'Repasa en el vídeo lo que fallaste. Lo tienes también en «Tests anteriores».'}
        />
        <ListaFallos
          fallos={falladas.map((p) => ({ id: p.id, prompt: p.prompt, reviewLabel: correcciones.get(p.id)?.reviewLabel }))}
          onVer={verEnElVideo}
        />
        {error ? <Aviso tono="rojo" icono="alert" texto={error.message} /> : null}
        <Boton titulo="Hacer otro test" icono="spark" onPress={onSalir} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={estilos.cabecera}>
        <Text style={estilos.meta} numberOfLines={1}>Repaso de {listaDeLecciones(sesionTest.lessonIds)}</Text>
        <Pressable accessibilityRole="button" onPress={pedirSalir} hitSlop={10} style={estilos.salirBtn}>
          <Icono nombre="x" tamano={15} color={colores.textoSuave} grosor={2.3} />
          <Text style={estilos.salir}>Salir</Text>
        </Pressable>
      </View>

      {confirmandoSalida ? (
        <Aparecer>
          <View style={[estilos.confirmar, sombras.tarjeta]} accessibilityRole="alert">
            <Text style={estilos.confirmarTitulo}>¿Salir del test?</Text>
            <Text style={estilos.meta}>Llevas {correcciones.size} de {preguntas.length}. Si sales, este test no se guarda.</Text>
            <View style={estilos.botones}>
              <View style={{ flex: 1 }}>
                <Boton titulo="Seguir" variante="suave" compacto onPress={() => { animarLayout(); setConfirmandoSalida(false); }} />
              </View>
              <View style={{ flex: 1 }}>
                <Boton titulo="Salir" variante="peligro" compacto onPress={onSalir} />
              </View>
            </View>
          </View>
        </Aparecer>
      ) : null}

      <BarraProgreso hechas={indice + (correccion ? 1 : 0)} total={preguntas.length} />

      <TarjetaPregunta
        numero={indice + 1}
        total={preguntas.length}
        pregunta={pregunta}
        correccion={correccion}
        onElegir={responder}
        ocupado={ocupado}
      />

      {/* Debajo de la tarjeta, como en el test de la lección: no empuja la pregunta. */}
      {correccion ? <Correccion correccion={{ ...correccion, questionId: pregunta.id }} /> : null}
      {error ? <Aviso tono="rojo" icono="alert" texto={error.message} /> : null}

      <View style={estilos.botones}>
        {correccion && !correccion.correct ? (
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
            ? <Boton titulo="Ver nota" icono="check" cargando={ocupado && Boolean(correccion)} desactivado={!correccion} onPress={terminar} />
            : <Boton titulo="Siguiente" icono="arrowRight" desactivado={!correccion} onPress={() => { setIndice((n) => n + 1); onDesplazar?.('arriba'); }} />}
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  salirBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 8 },
  salir: { fontSize: 14, fontWeight: '600', color: colores.textoSuave },
  meta: { ...letra.pequena, color: colores.textoSuave },
  botones: { flexDirection: 'row', gap: 10 },
  confirmar: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 8 },
  confirmarTitulo: { ...letra.subtitulo, color: colores.texto },
});
