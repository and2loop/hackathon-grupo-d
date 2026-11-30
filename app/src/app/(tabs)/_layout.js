import { Tabs } from 'expo-router';
import { IslaNavegacion, ProveedorIsla } from '../../componentes/Isla.js';
import { colores } from '../../tema.js';

/** Barra inferior en isla flotante: Inicio · Cursos · Repaso · Perfil (SPEC §2). */
export default function TabLayout() {
  return (
    <ProveedorIsla>
      <Tabs
        tabBar={(props) => <IslaNavegacion {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colores.fondo },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
        <Tabs.Screen name="cursos" options={{ title: 'Cursos' }} />
        <Tabs.Screen name="repaso" options={{ title: 'Repaso' }} />
        <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
      </Tabs>
    </ProveedorIsla>
  );
}
