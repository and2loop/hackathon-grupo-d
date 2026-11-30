import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Segmentado } from '../../componentes/repaso/Segmentado.js';
import { TestsDeRepaso } from '../../componentes/repaso/TestsDeRepaso.js';
import { Chat } from '../../componentes/tutor/Chat.js';
import { colores, letra, medidas } from '../../tema.js';

const PARTES = [
  { valor: 'tests', titulo: 'Tests' },
  { valor: 'tutor', titulo: 'Tutor' },
];

/**
 * Pestaña Repaso: «Tests | Tutor» arriba (mockups 6 y 7). Acepta `pestana` (`'tests'` o `'tutor'`).
 * Las dos partes siguen montadas al cambiar de una a otra, así que el test en curso y el chat
 * no se pierden (ni al volver del vídeo).
 */
export default function Repaso() {
  const { pestana } = useLocalSearchParams();
  const [parte, setParte] = useState(pestana === 'tutor' ? 'tutor' : 'tests');

  useEffect(() => {
    if (pestana === 'tutor' || pestana === 'tests') setParte(pestana);
  }, [pestana]);

  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      {/* Raíz de la pestaña: así el desplazamiento por el teclado no necesita desfase (docs.expo.dev/guides/keyboard-handling). */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={estilos.cabecera}>
          <Text style={estilos.titulo} accessibilityRole="header">Repaso</Text>
          <Segmentado opciones={PARTES} valor={parte} onCambio={setParte} />
        </View>
        <View style={[{ flex: 1 }, parte !== 'tests' && estilos.oculto]}>
          <TestsDeRepaso />
        </View>
        <View style={[{ flex: 1 }, parte !== 'tutor' && estilos.oculto]}>
          <Chat activo={parte === 'tutor'} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  cabecera: { paddingHorizontal: medidas.hueco, paddingTop: medidas.hueco, paddingBottom: 12, gap: 12 },
  titulo: { ...letra.tituloGrande, color: colores.texto },
  oculto: { display: 'none' },
});
