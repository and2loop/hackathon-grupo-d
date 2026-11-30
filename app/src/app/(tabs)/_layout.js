import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colores } from '../../tema.js';

/** Icono sencillo con texto, sin librerías de iconos (cargan más en 4G). */
function icono(simbolo) {
  return ({ color }) => <Text style={{ fontSize: 20, color }}>{simbolo}</Text>;
}

/** Barra inferior: Inicio · Cursos · Repaso · Perfil (SPEC §2). */
export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colores.texto,
        tabBarInactiveTintColor: colores.textoSuave,
        tabBarStyle: { backgroundColor: colores.superficie, borderTopColor: colores.linea },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icono('⌂') }} />
      <Tabs.Screen name="cursos" options={{ title: 'Cursos', tabBarIcon: icono('▦') }} />
      <Tabs.Screen name="repaso" options={{ title: 'Repaso', tabBarIcon: icono('↻') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icono('◉') }} />
    </Tabs>
  );
}
