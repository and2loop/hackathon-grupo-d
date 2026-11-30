import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colores, letra, medidas } from '../../tema.js';

/**
 * Marco de las subpantallas de Perfil (Privacidad, Notificaciones, Cuenta). La pila pinta arriba
 * la cabecera con volver + marca 480; aquí se muestra el título grande y los márgenes de abajo.
 */
export function Subpantalla({ titulo, children }) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={estilos.fondo} edges={['left', 'right']}>
      <Stack.Screen options={{ title: titulo }} />
      <ScrollView
        contentContainerStyle={[estilos.contenido, { paddingBottom: Math.max(insets.bottom, 12) + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={estilos.titulo} accessibilityRole="header">{titulo}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: medidas.hueco, paddingTop: 4, gap: medidas.separacion },
  titulo: { ...letra.tituloGrande, fontSize: 30, lineHeight: 36, color: colores.texto, marginBottom: 2 },
});
