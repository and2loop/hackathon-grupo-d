import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '../../haptica.js';
import { colores, sombras } from '../../tema.js';
import { NATIVO } from '../movimiento.js';

const RELLENO = 3;

/**
 * Control segmentado tipo iOS («Tests | Tutor», «Entrar | Crear cuenta»), como el del mockup
 * Agrupado. La píldora blanca se desliza con un muelle hasta la opción elegida.
 * @param {{opciones: Array<{valor: string, titulo: string}>, valor: string, onCambio: (valor: string) => void}} props
 */
export function Segmentado({ opciones, valor, onCambio }) {
  const [ancho, setAncho] = useState(0);
  const indice = Math.max(0, opciones.findIndex((opcion) => opcion.valor === valor));
  const posicion = useRef(new Animated.Value(indice)).current;

  useEffect(() => {
    Animated.spring(posicion, { toValue: indice, useNativeDriver: NATIVO, speed: 20, bounciness: 5 }).start();
  }, [indice, posicion]);

  const anchoOpcion = ancho > 0 ? (ancho - RELLENO * 2) / opciones.length : 0;
  const desplazamiento = posicion.interpolate({
    inputRange: opciones.map((_, i) => i),
    outputRange: opciones.map((_, i) => i * anchoOpcion),
  });

  return (
    <View
      style={estilos.marco}
      accessibilityRole="tablist"
      onLayout={({ nativeEvent }) => setAncho(nativeEvent.layout.width)}
    >
      {anchoOpcion > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[estilos.pildora, sombras.tarjeta, { width: anchoOpcion, transform: [{ translateX: desplazamiento }] }]}
        />
      ) : null}
      {opciones.map((opcion) => {
        const activa = opcion.valor === valor;
        return (
          <Pressable
            key={opcion.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            onPress={() => {
              if (activa) return;
              vibrar('seleccion');
              onCambio(opcion.valor);
            }}
            style={estilos.opcion}
          >
            <Text style={[estilos.texto, activa && estilos.textoActivo]}>{opcion.titulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: {
    flexDirection: 'row',
    padding: RELLENO,
    borderRadius: 12,
    backgroundColor: colores.linea,
  },
  pildora: {
    position: 'absolute',
    top: RELLENO,
    bottom: RELLENO,
    left: RELLENO,
    borderRadius: 9,
    backgroundColor: colores.superficie,
  },
  opcion: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  texto: { fontSize: 15, fontWeight: '600', color: colores.textoSuave },
  textoActivo: { color: colores.texto, fontWeight: '700' },
});
