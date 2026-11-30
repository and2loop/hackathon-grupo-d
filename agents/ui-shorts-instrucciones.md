# Interfaz · Shorts · plan

Plan de la pantalla Shorts de la app Expo (issue #4, rama `UI-Shorts`). Mockup 5, layout 1 «Texto arriba», estilo «Agrupado» con la paleta «480 original». El contrato es [src/shorts/README.md](../src/shorts/README.md).

## Ficheros

- `app/src/app/shorts.js`: la ruta. Lee `lessonId` (opcional), carga el feed y monta la lista.
- `app/src/componentes/shorts/TarjetaShort.js`: una tarjeta a pantalla completa.
- `app/src/componentes/shorts/tipos.js`: el nombre en español de cada `kind` del catálogo.
- ~~`app/src/componentes/shorts/Reproductor.js` y `Reproductor.web.js`~~ (en la integración se cambió por `app/src/componentes/VideoYouTube.web.js`, común con Lección): en el móvil era el `VideoYouTube` común; en el navegador, un iframe de YouTube. Hacía falta porque `react-native-youtube-iframe` no empaqueta en web (pide `react-native-web-webview`, que no está instalado): sin esto, `expo start --web` falla en cuanto una pantalla importa `VideoYouTube`.

No se toca ningún fichero compartido ni se añaden dependencias.

## Cómo funciona

1. **Carga:** `useCarga` llama a `shorts.loadFeed(studentId, { courseId, lessonId })`. Sin `lessonId`, el feed del curso (51 clips).
2. **Lista:** `FlatList` vertical con `pagingEnabled`, `getItemLayout` (cada tarjeta mide el alto de la pantalla, medido con `onLayout`) e `initialScrollIndex={feed.index}`, para abrir en el short guardado. Se pintan pocas tarjetas a la vez (`windowSize` 3) para ir bien en 4G.
3. **Tarjeta visible:** `onViewableItemsChanged` (umbral del 60 %) decide cuál es. Solo esa monta `VideoYouTube`, de `start` a `end`, y se reproduce. Las demás pintan una miniatura ligera de YouTube (`mqdefault.jpg`, unos 10 KB) con el tramo de tiempo.
4. **Al cambiar de tarjeta** (con una espera corta para no guardar cada clip por el que se pasa de largo):
   - `shorts.moveTo(studentId, { courseId, lessonId?, shortId })`, en cola para que los guardados no se crucen;
   - `analytics.track({ tipo: 'short_visto', lessonId, segmentId })`, con el tramo de `findShort(shortId).short.segmentId`.
   - Si el guardado falla, la tarjeta sigue y sale un aviso con «Reintentar» (README: conservar la vista y ofrecer reintentar).
   - Se usa la tarjeta visible y no `onMomentumScrollEnd`, porque en el navegador ese evento no siempre llega.
5. **Tarjeta (texto arriba):** barras de progreso de los clips de la lección, el tipo de momento, `title` y `reason`; debajo el clip; abajo la lección y «Clip k de n», y a la derecha los dos botones redondos del mockup. **Sin código:** el catálogo no lo tiene.
6. **Botones:**
   - «Ver en el vídeo» → `shorts.videoFromShort(studentId, { courseId, lessonId: item.lessonId }, shortId)` → `abrirDestino(router, destino)`: abre el tramo completo en Lección.
   - «Preguntar al tutor» → `shorts.askTutor(...)` → `irATutor(router, { lessonId, segmentId })`.
   - Volver: botón de 48 px arriba a la izquierda, siempre encima de la lista. Si no hay pantalla anterior, va a Inicio.
7. **Errores:** si el feed no carga (`NOT_ENROLLED`, `STORAGE_ERROR`…), `ErrorConReintento` con el botón de volver. Con `NOT_ENROLLED` no hay «Reintentar», porque no cambiaría nada.
8. **Al ir a Lección o al tutor y volver:** sin foco, el clip deja de sonar y se ignoran los cambios de tarjeta visible. Al volver, la lista se recoloca en su clip. En el navegador, la pantalla oculta pierde el scroll y, sin esto, volvía al clip 1 y lo guardaba.

## Decisiones de interfaz que tomo yo (revisables)

- Fondo grafito (`colores.oscuro`), como el mockup.
- Nombres de los tipos de momento: Regla, Definición, Error común, Diferencia, Ejemplo resuelto, Por qué, Analogía e Idea clave.
- Al terminar el clip, botón «Volver a ver» encima del reproductor; el último clip avisa de que no hay más.

## Cómo se comprueba

- `npx expo export --platform android --output-dir /tmp/export-shorts`.
- Las dos suites de Node de `AGENTS.md`.
- En el navegador contra la API propia (puerto 3103): `/shorts?lessonId=1.2` y `/shorts`, deslizar, guardar y reabrir.
- En el móvil (lo prueba Andrés con Expo Go): deslizar, que solo suene el visible y la fluidez.

## Herramienta y modelo

Claude Code con Claude Opus 5.5 (`claude-opus-5-5`), en un hilo de T3 Code, el 30/11/2026.
