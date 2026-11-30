import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colores, medidas } from '../tema.js';

/**
 * Botón grande, fácil de pulsar con el pulgar.
 * @param {{titulo: string, onPress: () => void, variante?: 'primario'|'secundario'|'texto', cargando?: boolean, desactivado?: boolean}} props
 */
export function Boton({ titulo, onPress, variante = 'primario', cargando = false, desactivado = false }) {
  const inactivo = desactivado || cargando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      onPress={onPress}
      disabled={inactivo}
      style={({ pressed }) => [
        estilos.base,
        estilos[variante],
        pressed && { opacity: 0.7 },
        inactivo && { opacity: 0.5 },
      ]}
    >
      {cargando
        ? <ActivityIndicator color={variante === 'primario' ? colores.sobrePrimario : colores.texto} />
        : <Text style={[estilos.texto, variante === 'primario' && { color: colores.sobrePrimario }]}>{titulo}</Text>}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: medidas.toque,
    borderRadius: medidas.radioBoton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primario: { backgroundColor: colores.primario },
  secundario: { backgroundColor: colores.superficie },
  texto: { fontSize: 17, fontWeight: '600', color: colores.texto },
});
