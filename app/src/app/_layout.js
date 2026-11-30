import { Redirect, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Cargando } from '../componentes/Estados.js';
import { SesionProvider, useSesion } from '../sesion.js';
import { colores } from '../tema.js';

/** Sin sesión, todo lleva a /entrar; con sesión, /entrar lleva a Inicio. */
function Rutas() {
  const { cargando, sesion } = useSesion();
  const segmentos = useSegments();
  if (cargando) return <Cargando />;
  const enEntrar = segmentos[0] === 'entrar';
  if (!sesion && !enEntrar) return <Redirect href="/entrar" />;
  if (sesion && enEntrar) return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colores.texto,
        headerStyle: { backgroundColor: colores.fondo },
        headerShadowVisible: false,
        headerBackTitle: 'Atrás',
        contentStyle: { backgroundColor: colores.fondo },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="entrar" options={{ headerShown: false }} />
      <Stack.Screen name="leccion/[lessonId]" options={{ title: 'Lección' }} />
      <Stack.Screen name="test/[lessonId]" options={{ title: 'Test' }} />
      <Stack.Screen name="shorts" options={{ headerShown: false }} />
      <Stack.Screen name="tutor" options={{ title: 'Tutor digital' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SesionProvider>
        <StatusBar style="dark" />
        <Rutas />
      </SesionProvider>
    </SafeAreaProvider>
  );
}
