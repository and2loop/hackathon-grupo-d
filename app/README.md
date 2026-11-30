# App del alumno (Expo)

La app móvil de 480 Academy. Usa la lógica de `../src` (servicios con sus pruebas en Node) y habla con nuestra API (`../api`).

## Arrancar la demo

Hacen falta dos terminales en el mismo portátil, y el móvil en la misma wifi.

```bash
# 1. La API, aceptando conexiones del móvil (desde la raíz del repo)
API_HOST=0.0.0.0 node api/start.mjs

# 2. La app (desde app/)
cd app
npm install          # solo la primera vez
npx expo start       # escanea el QR con Expo Go
```

La app busca la API en el mismo ordenador que sirve la app, en el puerto 3000. Si está en otro sitio, arranca con `EXPO_PUBLIC_API_URL=http://<ip>:3000 npx expo start`. En modo desarrollo, la pantalla de entrar muestra la dirección que usa.

Para entrar con las cuentas de demo y ver el panel con datos, prepara antes la base de datos: [api/README.md](../api/README.md#preparar-las-cuentas-de-demo).

## Cómo está hecha

```
app/
  src/
    app/                 pantallas (Expo Router: cada fichero es una ruta)
      _layout.js         sesión y pila de navegación; sin sesión manda a /entrar
      entrar.js          entrar o crear cuenta
      (tabs)/            barra inferior: index (Inicio), cursos, repaso y perfil
      leccion/[lessonId].js
      test/[lessonId].js
      shorts.js
      tutor.js
    componentes/         piezas comunes: Pantalla, Boton, Grupo/Fila, Cargando, ErrorConReintento, VideoYouTube y useCarga
    sesion.js            useSesion(): servicios, studentId, entrar, registrarse y salir
    servicios.js         monta los servicios de ../src con el transporte de la sesión (una sola instancia de Cursos)
    navegacion.js        rutas, parámetros y funciones para abrir cada pantalla
    catalogo.js          lo que las pantallas usan del catálogo (COURSE_ID, secondsToMMSS…)
    config.js            dirección de la API
    tema.js              colores y medidas de los mockups
  metro.config.js        deja a Metro usar ../src con los paquetes de app/node_modules
```

## Una pantalla, paso a paso

```js
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { useCarga } from '../../componentes/useCarga.js';
import { COURSE_ID } from '../../catalogo.js';
import { irATest } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';

export default function Leccion() {
  const { lessonId } = useLocalSearchParams();
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const { datos, error, cargando, recargar } = useCarga(
    () => servicios.lesson.loadLesson(studentId, { courseId: COURSE_ID, lessonId }),
    [lessonId],
  );
  if (cargando) return <Cargando />;
  if (error) return <ErrorConReintento error={error} onReintentar={recargar} />;
  // … pinta `datos` y abre el test con irATest(router, { lessonId, entry: 'before_video' })
}
```

## Cómo se comprueba

- `npx expo export --platform android --output-dir /tmp/export` tiene que empaquetar sin errores.
- `npx expo start --web` abre la app en el navegador. Sirve para capturas, pero el vídeo de YouTube se ve mejor en el móvil.
- La prueba buena es en el móvil con Expo Go. Para el «hecho», sigue [CONTRIBUTING.md](../CONTRIBUTING.md).
