import { Redirect, Stack, useSegments } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Cabecera } from '../componentes/Cabecera.js';
import { Girando } from '../componentes/Estados.js';
import { SesionProvider, useSesion } from '../sesion.js';
import { colores } from '../tema.js';

/** Cabecera común de las pantallas de la pila: botón redondo atrás, marca 480 y campana. */
function CabeceraPila({ navigation, back, options }) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: colores.fondo }}>
      <Cabecera
        atras={back ? () => navigation.goBack() : null}
        campana={options.title !== 'Notificaciones'}
      />
    </SafeAreaView>
  );
}

/** Sin sesión, todo lleva a /entrar; con sesión, /entrar lleva a Inicio. */
function Rutas() {
  const { cargando, sesion } = useSesion();
  const segmentos = useSegments();
  if (cargando) return <Girando />;
  const enEntrar = segmentos[0] === 'entrar';
  if (!sesion && !enEntrar) return <Redirect href="/entrar" />;
  if (sesion && enEntrar) return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{
        header: (props) => <CabeceraPila {...props} />,
        contentStyle: { backgroundColor: colores.fondo },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="entrar" options={{ headerShown: false }} />
      <Stack.Screen name="curso/[courseId]" options={{ title: 'Temario' }} />
      <Stack.Screen name="leccion/[lessonId]" options={{ title: 'Lección' }} />
      <Stack.Screen name="test/[lessonId]" options={{ title: 'Test' }} />
      <Stack.Screen name="shorts" options={{ headerShown: false }} />
      <Stack.Screen name="tutor" options={{ title: 'Tutor digital' }} />
    </Stack>
  );
}

export default function RootLayout() {
  // La app va en vertical; solo el vídeo en pantalla completa gira a horizontal (VideoYouTube.js).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <SesionProvider>
        <StatusBar style="dark" />
        <Rutas />
      </SesionProvider>
    </SafeAreaProvider>
  );
}
