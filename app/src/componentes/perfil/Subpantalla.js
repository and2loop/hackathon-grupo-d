import { Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colores, medidas } from '../../tema.js';

/**
 * Marco de las subpantallas de Perfil (Privacidad, Notificaciones, Cuenta). La pila ya pinta
 * la cabecera con «Atrás», así que aquí solo se respetan los márgenes de abajo y los lados.
 */
export function Subpantalla({ titulo, children }) {
  return (
    <SafeAreaView style={estilos.fondo} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: titulo }} />
      <ScrollView contentContainerStyle={estilos.contenido}>{children}</ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: medidas.hueco, gap: 12, paddingBottom: 32 },
});
