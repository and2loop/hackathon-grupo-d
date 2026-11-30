import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, medidas } from '../tema.js';

/** Grupo blanco con esquinas redondeadas, como las listas de iOS. */
export function Grupo({ titulo, children }) {
  return (
    <View style={{ gap: 6 }}>
      {titulo ? <Text style={estilos.cabecera}>{titulo.toUpperCase()}</Text> : null}
      <View style={estilos.grupo}>{children}</View>
    </View>
  );
}

/**
 * Fila de un grupo. Si recibe `onPress`, se puede pulsar y muestra la flecha.
 * @param {{titulo: string, detalle?: string, derecha?: string, onPress?: () => void, ultima?: boolean}} props
 */
export function Fila({ titulo, detalle, derecha, onPress, ultima = false }) {
  const contenido = (
    <View style={[estilos.fila, !ultima && estilos.separador]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
      {derecha ? <Text style={estilos.detalle}>{derecha}</Text> : null}
      {onPress ? <Text style={estilos.flecha}>›</Text> : null}
    </View>
  );
  if (!onPress) return contenido;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {contenido}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cabecera: { fontSize: 13, color: colores.textoSuave, marginLeft: 16 },
  grupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  fila: { minHeight: medidas.toque, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.linea },
  titulo: { fontSize: 16, color: colores.texto },
  detalle: { fontSize: 14, color: colores.textoSuave },
  flecha: { fontSize: 22, color: colores.textoSuave },
});
