import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, sombras } from '../../tema.js';

/**
 * Control segmentado tipo iOS («Tests | Tutor»), como el del mockup Agrupado de Repaso.
 * @param {{opciones: Array<{valor: string, titulo: string}>, valor: string, onCambio: (valor: string) => void}} props
 */
export function Segmentado({ opciones, valor, onCambio }) {
  return (
    <View style={estilos.marco} accessibilityRole="tablist">
      {opciones.map((opcion) => {
        const activa = opcion.valor === valor;
        return (
          <Pressable
            key={opcion.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            onPress={() => onCambio(opcion.valor)}
            style={[estilos.opcion, activa && [estilos.activa, sombras.tarjeta]]}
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
    padding: 3,
    borderRadius: 10,
    backgroundColor: colores.linea,
  },
  opcion: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  activa: { backgroundColor: colores.superficie },
  texto: { fontSize: 15, fontWeight: '600', color: colores.textoSuave },
  textoActivo: { color: colores.texto, fontWeight: '700' },
});
