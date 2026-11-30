import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, medidas } from '../../tema.js';

/**
 * Control segmentado tipo iOS («Tests | Tutor»), como el del mockup de Repaso.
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
            style={[estilos.opcion, activa && estilos.activa]}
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
    padding: 4,
    borderRadius: medidas.radio - 2,
    backgroundColor: colores.linea,
  },
  opcion: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: medidas.radio - 6,
  },
  activa: {
    backgroundColor: colores.superficie,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  texto: { fontSize: 15, fontWeight: '700', color: colores.textoSuave },
  textoActivo: { color: colores.texto },
});
