import { useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { KeyboardAvoidingView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chat } from '../componentes/tutor/Chat.js';
import { colores } from '../tema.js';

/**
 * Tutor digital como pantalla propia: se abre desde Lección y desde Shorts con `irATutor`.
 * Parámetros: `lessonId?` (lección de la pregunta) y `segmentId?` (tramo del short, para «Sobre: …»).
 */
export default function Tutor() {
  const { lessonId, segmentId } = useLocalSearchParams();
  const alturaCabecera = useHeaderHeight();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }} edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={alturaCabecera}>
        <View style={{ flex: 1, paddingTop: 8 }}>
          <Chat lessonId={lessonId || undefined} segmentId={segmentId || undefined} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
