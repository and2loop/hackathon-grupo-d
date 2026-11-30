import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colores, letra, medidas } from '../tema.js';

/**
 * Marco de cada pantalla: fondo gris iOS, márgenes seguros y título grande opcional.
 * @param {{titulo?: string, subtitulo?: string, desplazable?: boolean, children: any}} props
 */
export function Pantalla({ titulo, subtitulo, desplazable = true, children }) {
  const contenido = (
    <>
      {titulo ? <Text style={estilos.titulo} accessibilityRole="header">{titulo}</Text> : null}
      {subtitulo ? <Text style={estilos.subtitulo}>{subtitulo}</Text> : null}
      {children}
    </>
  );
  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      {desplazable
        ? <ScrollView contentContainerStyle={estilos.contenido}>{contenido}</ScrollView>
        : <View style={[estilos.contenido, { flex: 1 }]}>{contenido}</View>}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: medidas.hueco, gap: 12, paddingBottom: 32 },
  titulo: { ...letra.tituloGrande, color: colores.texto },
  subtitulo: { ...letra.cuerpo, color: colores.textoSuave, marginTop: -6 },
});
