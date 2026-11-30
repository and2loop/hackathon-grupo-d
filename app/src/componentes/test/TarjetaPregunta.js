import { StyleSheet, Text, View } from 'react-native';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Icono } from '../Icono.js';
import { Aparecer, Pulsable } from '../movimiento.js';
import { BarraProgreso as Barra } from '../Piezas.js';

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Barra fina de avance del test (crece con animación). @param {{hechas: number, total: number}} props */
export function BarraProgreso({ hechas, total }) {
  return <Barra valor={total > 0 ? hechas / total : 0} alto={6} />;
}

/**
 * Tarjeta de una pregunta (mockup 4, layout «Tarjeta»): «Pregunta n de N», enunciado y opciones A–D.
 * Tras corregir, pinta en verde 480 la correcta (`.op.ok`) y con borde rojo la elegida si falló (`.op.ko`).
 * @param {{numero: number, total: number, pregunta: {id: string, prompt: string, options: string[]},
 *   correccion?: {optionIndex: number, correctOptionIndex: number, correct: boolean}|null,
 *   onElegir: (indice: number) => void, ocupado?: boolean}} props
 */
export function TarjetaPregunta({ numero, total, pregunta, correccion, onElegir, ocupado = false }) {
  // Cada pregunta nueva entra con un desplazamiento corto desde la derecha.
  return (
    <Aparecer clave={pregunta.id} desde="derecha" style={[estilos.tarjeta, sombras.tarjeta]}>
      <Text style={estilos.numero}>Pregunta {numero} de {total}</Text>
      <Text style={estilos.enunciado} accessibilityRole="header">{pregunta.prompt}</Text>
      <View style={{ gap: 10 }}>
        {pregunta.options.map((opcion, i) => {
          const esCorrecta = correccion && i === correccion.correctOptionIndex;
          const esFallo = correccion && !correccion.correct && i === correccion.optionIndex;
          return (
            <Pulsable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Opción ${LETRAS[i]}: ${opcion}${esCorrecta ? '. Correcta' : ''}${esFallo ? '. Tu respuesta, incorrecta' : ''}`}
              accessibilityState={{ disabled: Boolean(correccion) || ocupado, selected: correccion?.optionIndex === i }}
              disabled={Boolean(correccion) || ocupado}
              onPress={() => onElegir(i)}
              haptica={false}
              escala={0.98}
              style={[estilos.opcion, esCorrecta && estilos.correcta, esFallo && estilos.fallo]}
            >
              <View style={[estilos.letraCaja, esCorrecta && estilos.letraCajaCorrecta, esFallo && estilos.letraCajaFallo]}>
                {esCorrecta ? (
                  <Icono nombre="check" tamano={15} color={colores.sobrePrimario} grosor={2.8} />
                ) : esFallo ? (
                  <Icono nombre="x" tamano={14} color="#FFFFFF" grosor={2.8} />
                ) : (
                  <Text style={estilos.letraTexto}>{LETRAS[i]}</Text>
                )}
              </View>
              <Text style={[estilos.textoOpcion, esCorrecta && { color: colores.sobrePrimario, fontWeight: '700' }]}>
                {opcion}
              </Text>
            </Pulsable>
          );
        })}
      </View>
    </Aparecer>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 18, gap: 10 },
  numero: { ...letra.pequena, fontWeight: '600', color: colores.textoSuave },
  enunciado: { fontSize: 20, fontWeight: '700', color: colores.texto, lineHeight: 25, marginBottom: 4, letterSpacing: -0.2 },
  opcion: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: medidas.radioBoton,
    backgroundColor: colores.fondo,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  correcta: { backgroundColor: colores.primario, borderColor: colores.primario },
  fallo: { backgroundColor: colores.superficie, borderWidth: 2, borderColor: colores.error },
  letraCaja: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.linea,
  },
  letraCajaCorrecta: { backgroundColor: 'rgba(16, 35, 26, 0.16)' },
  letraCajaFallo: { backgroundColor: colores.error },
  letraTexto: { fontSize: 13, fontWeight: '800', color: colores.texto },
  textoOpcion: { ...letra.cuerpo, flex: 1, fontWeight: '600', color: colores.texto, lineHeight: 20 },
});
