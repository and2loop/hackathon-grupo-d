# Shorts · instrucciones del agente · Issue #4

**Rama:** `Shorts` (creada desde `main` actualizado) · **Issue:** [#4 Alumno · Ver el contenido en vídeos cortos](https://github.com/and2loop/hackathon-grupo-d/issues/4) · **Prioridad:** imprescindible · **Estimación del enunciado:** 2 h.

## Qué pide la issue

1. Cada lección tiene sus shorts (51 en total, de 1 a 6 por lección) y **se pasan deslizando** (gesto tipo TikTok: arrastras y aparece el siguiente).
2. Cada short muestra su `title` y su `reason`. El catálogo no tiene `code`, así que no se pinta.
3. «Ver en el vídeo» abre su trozo del vídeo completo, y desde el short se puede preguntar al tutor digital.
4. Se guarda por qué short iba el alumno.

## Qué ya estaba y no se toca

- Datos: `getShorts`, `getAllShorts`, `getShortSegment`, `findShort` (`src/data/catalog.js`), con 51 shorts.
- `lesson.videoFromShort` («ver en el vídeo») y `courses.saveLessonPosition` en modo `shorts` (guarda el `segmentId`).
- `courses.getLessonTarget(..., 'shorts')` y `courses.getResumeTarget(..., 'shorts')` para reanudar.

## Decisiones de diseño

- **Primero la lógica, la interfaz al final** ([AGENTS.md](../../AGENTS.md)): el deslizamiento es de la pantalla, que va en `User-interface`. Aquí queda el contrato que esa pantalla consume, documentado en el [README de Shorts](../../src/shorts/README.md).
- **Un servicio, dos feeds:** con `lessonId` da los clips de esa lección (`clipIndex`/`clipCount` para «Clip 2 de 5»); sin él, los 51 del curso. El `Feed` trae `shortId` e `index` del punto en el que va el alumno.
- **Reanudar sin leer las 15 lecciones:** el feed de curso usa `courses.getResumeTarget(studentId, courseId, 'shorts')`, que ya devuelve el short guardado de la lección de reanudación.
- **Guardar en cada deslizamiento:** `moveTo` delega en `courses.saveLessonPosition(..., { mode: 'shorts', segmentId })`, que es lo que ya Lección y Cursos esperan.
- **«Ver en el vídeo» abre el trozo completo** (`fullSegment: true` por defecto), como pide la issue; `false` abre el segundo exacto del clip.
- **«Preguntar al tutor» solo devuelve un destino** (`screen: 'tutor'` con `lessonId`, `shortId` y `segmentId`). El tutor digital es la issue #7: aquí no se envía nada.
- **Errores:** `ShortsError` con `SHORT_NOT_FOUND` e `INVALID_STEP`; el resto (`NOT_ENROLLED`, `LESSON_NOT_FOUND`, `COURSE_NOT_FOUND`, `INVALID_STUDENT`, `STORAGE_ERROR`) lo propaga Cursos.

## Archivos

| Archivo | Qué contiene |
| --- | --- |
| `src/shorts/index.js` | `createShortsService({ courses, lesson })`, `ShortsError` y `adjacentShort` |
| `src/shorts/README.md` | Contrato de pantalla, errores, privacidad y comprobaciones |
| `tests/shorts/shorts.test.mjs` | 9 pruebas de Node con `node:test` |
| `docs/recursos.md` | Índice de funciones actualizado en el mismo PR |

## Cómo se comprueba

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
unshare --user --map-root-user --net node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
```

Resultado: 56 pruebas en verde (47 de `main` + 9 nuevas), también con la red aislada.

## Pendiente

- La pantalla con el deslizamiento (`User-interface`): `FlatList` vertical con `pagingEnabled`, `initialScrollIndex={feed.index}`, `moveTo` en `onMomentumScrollEnd` y los botones «Ver en el vídeo» y «Preguntar al tutor».
- Abrir el feed desde Lección («Ver en shorts, N clips») y desde Cursos.
- Probarlo en el móvil con Expo Go (no se puede desde este entorno).
