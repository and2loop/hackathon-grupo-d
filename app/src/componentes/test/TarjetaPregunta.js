import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, letra, medidas } from '../../tema.js';

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Barra fina de avance del test. @param {{hechas: number, total: number}} props */
export function BarraProgreso({ hechas, total }) {
  const ancho = total > 0 ? `${Math.round((hechas / total) * 100)}%` : '0%';
  return (
    <View style={estilos.barra} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: hechas }}>
      <View style={[estilos.relleno, { width: ancho }]} />
    </View>
  );
}

/**
 * Tarjeta de una pregunta (mockup 4, layout «Tarjeta»): «Pregunta n de N», enunciado y opciones A–D.
 * Tras corregir, marca en verde la correcta y en rojo la elegida si falló.
 * @param {{numero: number, total: number, pregunta: {id: string, prompt: string, options: string[]},
 *   correccion?: {optionIndex: number, correctOptionIndex: number, correct: boolean}|null,
 *   onElegir: (indice: number) => void, ocupado?: boolean}} props
 */
export function TarjetaPregunta({ numero, total, pregunta, correccion, onElegir, ocupado = false }) {
  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.numero}>Pregunta {numero} de {total}</Text>
      <Text style={estilos.enunciado} accessibilityRole="header">{pregunta.prompt}</Text>
      <View style={{ gap: 8 }}>
        {pregunta.options.map((opcion, i) => {
          const esCorrecta = correccion && i === correccion.correctOptionIndex;
          const esFallo = correccion && !correccion.correct && i === correccion.optionIndex;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Opción ${LETRAS[i]}: ${opcion}${esCorrecta ? '. Correcta' : ''}${esFallo ? '. Tu respuesta, incorrecta' : ''}`}
              accessibilityState={{ disabled: Boolean(correccion) || ocupado, selected: correccion?.optionIndex === i }}
              disabled={Boolean(correccion) || ocupado}
              onPress={() => onElegir(i)}
              style={({ pressed }) => [
                estilos.opcion,
                esCorrecta && estilos.correcta,
                esFallo && estilos.fallo,
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={[estilos.letra, esCorrecta && estilos.letraCorrecta, esFallo && estilos.letraFallo]}>
                {esCorrecta ? '✓' : esFallo ? '✕' : LETRAS[i]}
              </Text>
              <Text style={estilos.textoOpcion}>{opcion}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { height: 6, borderRadius: 3, backgroundColor: colores.linea, overflow: 'hidden' },
  relleno: { height: 6, backgroundColor: colores.primario },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 10 },
  numero: { ...letra.pequena, color: colores.textoSuave },
  enunciado: { fontSize: 20, fontWeight: '700', color: colores.texto, marginBottom: 4 },
  opcion: {
    minHeight: medidas.toque,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: medidas.radioBoton,
    backgroundColor: colores.fondo,
  },
  correcta: { backgroundColor: '#E3F9E9', borderWidth: 2, borderColor: colores.acierto },
  fallo: { backgroundColor: '#FFE5E3', borderWidth: 2, borderColor: colores.error },
  letra: {
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 28,
    fontWeight: '700',
    color: colores.texto,
    backgroundColor: colores.superficie,
    overflow: 'hidden',
  },
  letraCorrecta: { backgroundColor: colores.acierto, color: colores.superficie },
  letraFallo: { backgroundColor: colores.error, color: colores.superficie },
  textoOpcion: { ...letra.cuerpo, flex: 1, color: colores.texto },
});
