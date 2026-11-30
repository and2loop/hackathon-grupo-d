import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '../../haptica.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Icono } from '../Icono.js';
import { Aparecer, NATIVO, Pulsable } from '../movimiento.js';

/**
 * Piezas comunes del test de la lección y del test de repaso, para que los dos se vean y
 * se comporten igual: la corrección, la nota final y la lista de fallos.
 */

/**
 * Corrección de una pregunta. Va **debajo** de la tarjeta, cerca del pulgar, para no empujar
 * la pregunta que el alumno acaba de tocar. Aparece con un fundido corto. La vibración la lanza
 * quien recibe la corrección (`vibrarCorreccion`), no al volver a ver una pregunta ya respondida.
 * @param {{correccion: {questionId?: string, correct: boolean, explanation?: string, reviewLabel?: string|null}}} props
 */
export function Correccion({ correccion }) {
  const { correct, explanation } = correccion;
  return (
    <Aparecer clave={correccion.questionId}>
      <View style={[estilos.correccion, correct ? estilos.correccionBien : estilos.correccionMal]} accessibilityRole="alert">
        <View style={[estilos.correccionIcono, { backgroundColor: correct ? colores.progreso : colores.error }]}>
          <Icono nombre={correct ? 'check' : 'x'} tamano={14} color="#FFFFFF" grosor={3} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[estilos.correccionTitulo, { color: correct ? colores.primarioTexto : colores.error }]}>
            {correct ? '¡Correcta!' : 'Incorrecta'}
          </Text>
          {explanation ? <Text style={estilos.correccionTexto}>{explanation}</Text> : null}
        </View>
      </View>
    </Aparecer>
  );
}

/** Vibra al recibir una corrección: suave si acierta, doble si falla. */
export function vibrarCorreccion(correccion) {
  vibrar(correccion?.correct ? 'exito' : 'error');
}

/**
 * Tarjeta de la nota al terminar. Si aprueba (o no falla nada), el trofeo entra con un muelle
 * y el móvil vibra: una pequeña celebración.
 * @param {{bien: boolean, cifra: string, detalle?: string, texto: string, meta?: string}} props
 */
export function NotaFinal({ bien, cifra, detalle, texto, meta }) {
  const escala = useRef(new Animated.Value(bien ? 0.3 : 1)).current;
  useEffect(() => {
    if (!bien) return;
    vibrar('exito');
    Animated.spring(escala, { toValue: 1, useNativeDriver: NATIVO, speed: 9, bounciness: 14 }).start();
  }, [bien, escala]);
  return (
    <Aparecer>
      <View style={[estilos.nota, sombras.tarjeta, bien && estilos.notaBien]}>
        <Animated.View
          style={[estilos.notaIcono, bien ? estilos.notaIconoBien : estilos.notaIconoCasi, { transform: [{ scale: escala }] }]}
        >
          <Icono nombre={bien ? 'trophy' : 'target'} tamano={26} color={bien ? colores.sobrePrimario : colores.texto} grosor={2} />
        </Animated.View>
        {meta ? <Text style={estilos.meta}>{meta}</Text> : null}
        <Text style={estilos.notaCifra}>{cifra}</Text>
        {detalle ? <Text style={estilos.notaDetalle}>{detalle}</Text> : null}
        <Text style={estilos.notaTexto}>{texto}</Text>
      </View>
    </Aparecer>
  );
}

/**
 * Botón píldora «▶ Ver 03:12» que abre el trozo del vídeo que explica un fallo.
 * @param {{texto: string, onPress: () => void}} props
 */
export function BotonMinuto({ texto, onPress }) {
  return (
    <Pulsable accessibilityRole="button" accessibilityLabel={texto} onPress={onPress} hitSlop={4} escala={0.94} style={estilos.minuto}>
      <Icono nombre="play" tamano={12} color={colores.primario} />
      <Text style={estilos.minutoTexto}>{texto}</Text>
    </Pulsable>
  );
}

/**
 * «Para repasar»: las preguntas falladas, cada una con su «Ver MM:SS».
 * @param {{fallos: Array<{id: string, prompt: string, reviewLabel?: string|null}>, onVer: (id: string) => void}} props
 */
export function ListaFallos({ fallos, onVer }) {
  if (fallos.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={estilos.seccion} accessibilityRole="header">Para repasar</Text>
      <View style={[estilos.grupo, sombras.tarjeta]}>
        {fallos.map((fallo, i) => (
          <View key={fallo.id} style={[estilos.fallo, i < fallos.length - 1 && estilos.separador]}>
            <Text style={estilos.falloTexto} numberOfLines={3}>{fallo.prompt}</Text>
            {fallo.reviewLabel ? <BotonMinuto texto={fallo.reviewLabel} onPress={() => onVer(fallo.id)} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  correccion: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 14, borderRadius: medidas.radio },
  correccionBien: { backgroundColor: colores.primarioSuave },
  correccionMal: { backgroundColor: colores.errorSuave },
  correccionIcono: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  correccionTitulo: { fontSize: 16, lineHeight: 22, fontWeight: '800' },
  correccionTexto: { ...letra.cuerpo, color: colores.texto },
  nota: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 22, gap: 6, alignItems: 'center' },
  notaBien: { borderWidth: 1.5, borderColor: colores.primario },
  notaIcono: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  notaIconoBien: { backgroundColor: colores.primario },
  notaIconoCasi: { backgroundColor: colores.fondo },
  meta: { ...letra.pequena, color: colores.textoSuave, textAlign: 'center' },
  notaCifra: { fontSize: 42, lineHeight: 48, fontWeight: '800', color: colores.texto, fontVariant: ['tabular-nums'] },
  notaDetalle: { ...letra.subtitulo, color: colores.texto },
  notaTexto: { ...letra.cuerpo, color: colores.textoSuave, textAlign: 'center' },
  seccion: { ...letra.seccion, color: colores.texto, marginTop: 8 },
  grupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  fallo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  falloTexto: { flex: 1, fontSize: 14, lineHeight: 19, color: colores.texto },
  minuto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colores.oscuro,
  },
  minutoTexto: { fontSize: 13, fontWeight: '700', color: colores.primario, fontVariant: ['tabular-nums'] },
});
