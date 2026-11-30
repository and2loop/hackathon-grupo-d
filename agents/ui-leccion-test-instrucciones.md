# Interfaz · Lección y Test de la lección

Rama `UI-Leccion-Test` (issues #5 y #1). Hace las pantallas 3 (Lección, layout «Acciones») y 4 (Test, layout «Tarjeta»)
del mockup `agrupado-p480-22331131`, sobre los servicios `lesson` y `test` que ya están en `main`.

## Ficheros

| Fichero | Qué hace |
| --- | --- |
| `app/src/app/leccion/[lessonId].js` | Pantalla Lección: carga, reproductor, marcador, accesos, apartados y fin del vídeo. |
| `app/src/app/test/[lessonId].js` | Pantalla Test: intento de 8 preguntas, corrección, «Ver MM:SS», resultado. |
| `app/src/componentes/leccion/` | Piezas de Lección: aviso «Repasando», accesos con datos, tarjeta de fin de vídeo. |
| `app/src/componentes/test/` | Piezas de Test: tarjeta de pregunta, aviso de corrección, resultado. |

No se tocan ficheros compartidos (`servicios.js`, `navegacion.js`, `componentes/*.js`, `_layout.js`…), ni `src/` ni `api/`.

## Lección

1. `loadLesson(studentId, ids)`; si llega `positionSeconds`, con `{ mode: 'video', positionSeconds }` (el punto explícito manda).
2. `VideoYouTube` empieza en `datos.positionSeconds`. El segundo inicial se fija una vez para no reiniciar el reproductor.
3. Marcador con `savePosition` en orden (una cola de promesas): al empezar a reproducir (también el 0), con `onTiempo`
   (cada ~5 s), al pausar, al saltar a un apartado y antes de salir de la pantalla. Al perder el foco se pausa el vídeo
   y se descartan las notificaciones tardías.
4. Si falla el guardado (`STORAGE_ERROR`), aviso con «Reintentar» que reenvía el mismo punto.
5. Aviso «Repasando: …» si llega `segmentTitle`, con «Volver al test» (`router.back()`).
6. Tres accesos: Vídeo (duración), Shorts (nº de clips) → `irAShorts`, Test (nº de preguntas) → `irATest` con `after_video`.
   Antes de salir se guarda el punto y se espera.
7. «¿Ya sabes esto?» → `irATest` con `before_video`. Sin test (1.1): «Test no disponible» y desactivado.
8. Apartados con su minuto (`secondsToMMSS`): tocar uno salta el vídeo a ese segundo.
9. Fin del vídeo → `finishVideo`. Con test: tarjeta «Has terminado el vídeo» y botón al test (`after_video`).
   Con `canConfirm` (1.1): «Confirmar y continuar» → `confirmAndContinue(..., 'video_finished')` y abre la siguiente.
   Si la ficha se abre en el último segundo, se vuelve a ofrecer la acción.
10. «Preguntar al tutor» → `irATutor({ lessonId })`.

## Test

1. `startAttempt(studentId, { courseId, lessonId }, entry)`: 8 preguntas. `null` → «Esta lección no tiene test».
2. Tarjeta «Pregunta n de 8», barra de progreso y opciones A–D. Al tocar, `answerQuestion` y se marcan la correcta y la elegida.
3. Si falla: aviso arriba con la explicación y «Ver MM:SS» (`reviewLabel`) → `test.reviewQuestion` → `abrirDestino`.
   Lección se abre encima; al volver, `useFocusEffect` llama a `getAttempt` y repone las respuestas.
4. En la última, «Terminar test» → `submitAttempt`. Aprobado (6 de 8): «Siguiente lección» con `progress.nextTarget`
   (o «Curso terminado»). Suspenso: «Repetir test» (intento nuevo) o «Ver el vídeo».
5. `ATTEMPT_SAVE_ERROR` y fallos de confirmación: aviso con «Reintentar», que repite `submitAttempt` con la misma sesión.

## Comprobación

- `cd app && npx expo export --platform android --output-dir /tmp/export-leccion-test`.
- Las dos suites de Node de `AGENTS.md`.
- Recorrido en el navegador contra la API en el puerto 3102 con la cuenta con avance: continuar la 3.2, test,
  fallar una, «Ver MM:SS», volver, aprobar, siguiente lección; el fallo aparece en `http://localhost:3102/panel`.
- En el móvil (Andrés, Expo Go): el vídeo empieza en el segundo pedido y el salto de apartado funciona.

## Decisiones pequeñas de interfaz (revisables)

- Al terminar el vídeo no se abre el test solo: aparece la tarjeta «Has terminado el vídeo» con el botón. Así un
  repaso que llega al final no apila otro test encima del que está abierto.
- En modo repaso (llega `segmentTitle`) se oculta «¿Ya sabes esto?» y el aviso lleva «Volver donde estabas».
- «Siguiente lección» y «Confirmar y continuar» usan `router.replace` a `/leccion/[lessonId]` (misma ruta y
  parámetros que `irALeccion`) para no dejar el resultado del test en la pila.
- El resultado del test lista las preguntas falladas con su «Ver MM:SS».

## Avisos para Andrés (fuera de mis ficheros)

- **Web:** `react-native-youtube-iframe` necesita `react-native-web-webview` en el navegador y no está en
  `package.json`; sin él, `expo start --web` no empaqueta. En Expo Go no hace falta. Lo instalé con `--no-save` solo para probar.
- **Web:** la API no manda cabeceras CORS, así que la app en el navegador no puede hablar con ella. Probé con un proxy
  local fuera del repo. En el móvil no afecta.

## Herramienta y modelo

Claude Code (Claude Opus 5.5) en T3 Code, como uno de los 6 hilos paralelos de la interfaz.
