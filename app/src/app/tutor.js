import { useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chat } from '../componentes/tutor/Chat.js';
import { colores, letra, medidas } from '../tema.js';

/**
 * Tutor digital como pantalla propia: se abre desde Lección y desde Shorts con `irATutor`.
 * Parámetros: `lessonId?` (lección de la pregunta) y `segmentId?` (tramo del short, para «Sobre: …»).
 */
export default function Tutor() {
  const { lessonId, segmentId } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={estilos.fondo} edges={['left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        keyboardVerticalOffset={insets.top + 56}
      >
        <View style={estilos.cabeza}>
          <Text style={estilos.titulo} accessibilityRole="header">Tutor digital</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Chat lessonId={lessonId || undefined} segmentId={segmentId || undefined} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  cabeza: { paddingHorizontal: medidas.hueco, paddingBottom: 10 },
  titulo: { ...letra.tituloGrande, fontSize: 28, lineHeight: 34, color: colores.texto },
});
