# AGENTS.md de la app Expo

Lee antes el [AGENTS.md de la raíz](../AGENTS.md): sus reglas valen aquí. Esto añade lo propio de la app.

## Expo cambia mucho: no te fíes de lo que recuerdas

La app usa **Expo SDK 58**, con React Native 0.88, React 19.3 y Expo Router 58. Antes de usar una API de Expo o de React Native:

1. Lee la versión de `expo` en `package.json`.
2. Consulta la documentación de esa versión: `https://docs.expo.dev/versions/v58.0.0/`.
3. Para lo demás, mira `https://docs.expo.dev/llms.txt`.

## Comandos (desde `app/`)

```bash
npx expo install <paquete>   # SIEMPRE así, nunca npm install: elige la versión compatible con el SDK
npx expo start               # servidor de desarrollo (QR para Expo Go)
npx expo start --web         # la app en el navegador, para capturas
npx expo export --platform android --output-dir /tmp/export   # comprueba que empaqueta
```

## Reglas

- **Expo Go solo trae sus módulos nativos.** No añadas librerías con código nativo que no estén en Expo Go: la demo es en Expo Go.
- **No añadas dependencias sin preguntar a Andrés.** `package.json` lo comparten todos los hilos, y dos hilos que lo tocan chocan al fusionar.
- **Cada hilo toca solo sus ficheros.** Los compartidos son `src/sesion.js`, `src/servicios.js`, `src/navegacion.js`, `src/tema.js`, `src/componentes/*` y `src/app/_layout.js`. Si necesitas cambiar uno, pregunta antes. Si necesitas un componente nuevo solo para tu pantalla, ponlo en `src/componentes/<tu-pantalla>/`.
- **Las rutas y sus parámetros están en `src/navegacion.js`.** Para abrir otra pantalla, usa sus funciones (`irALeccion`, `irATest`, `irAShorts`, `irATutor` y `abrirDestino`).
- **Los datos salen de los servicios** de `useSesion().servicios`. El catálogo, de `src/catalogo.js`. Nunca leas el JSON ni AsyncStorage por tu cuenta. Los contratos están en `../docs/recursos.md` y en el README de cada módulo de `../src`.
- **Textos en español, con una mano y en 4G:** botones de 48 px como mínimo, lo importante abajo y nada de imágenes pesadas.
- **Diseño:** estilo «Agrupado» (tipo iOS), paleta «480 original» y layout `22331131`. Los colores están en `src/tema.js` y los mockups en `../docs/mockups/propuestas-diseno.html#agrupado-p480-22331131`.
- **Rutas con Expo Router:** cada fichero de `src/app/` es una pantalla. El código que no es pantalla va fuera de `src/app/`.
