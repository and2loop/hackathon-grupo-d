import Constants from 'expo-constants';

/**
 * Dirección de nuestra API (`node api/start.mjs`).
 *
 * 1. Si existe `EXPO_PUBLIC_API_URL`, se usa esa (por ejemplo, `http://192.168.1.20:3000`).
 * 2. Si no, se usa el mismo ordenador que sirve la app en Expo Go, en el puerto 3000. En la demo,
 *    la API y Metro corren en el mismo portátil, así que el móvil la encuentra sin configurar nada.
 *    La API tiene que arrancar con `API_HOST=0.0.0.0` para aceptar conexiones del móvil.
 */
export function urlDeLaApi() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:3000`;
}
