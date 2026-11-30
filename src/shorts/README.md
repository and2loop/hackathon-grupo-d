# Integración de Shorts · 480 Academy

Shorts es el feed de clips de una lección (o de todo el curso) que se pasa **deslizando**: la app pinta una tarjeta por pantalla y, al arrastrar hacia arriba o hacia abajo, aparece la siguiente, como en TikTok. Este servicio resuelve el feed, el short en el que va el alumno y las acciones de cada clip. La pantalla se hace en la rama `User-interface` con este contrato. [Mockup Shorts 1 · Texto arriba](../../docs/mockups/README.md)

## Crear el servicio

Comparte la misma instancia de Cursos y el mismo `studentId` que Lección. [Montar los servicios](../../docs/recursos.md#montar-los-servicios)

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';
import { createLessonService } from './src/leccion/index.js';
import { createShortsService } from './src/shorts/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));
export const lesson = createLessonService(courses);
export const shorts = createShortsService({ courses, lesson });
```

## Llamada | Devuelve

| Llamada | Devuelve |
| --- | --- |
| `shorts.loadFeed(studentId, { courseId, lessonId })` | El `Feed` de esa lección: sus clips (`1` a `6`) en orden de vídeo. |
| `shorts.loadFeed(studentId, { courseId })` | El `Feed` de todo el curso: los 51 shorts, de lección en lección. |
| `shorts.moveTo(studentId, { courseId, lessonId?, shortId })` | Guarda en qué short iba el alumno y devuelve su tarjeta (`FeedItem`). La interfaz la llama al terminar cada deslizamiento. |
| `shorts.videoFromShort(studentId, { courseId, lessonId }, shortId, { fullSegment? })` | «Ver en el vídeo»: destino del reproductor, con `mode: 'video'` y `positionSeconds`. Por defecto abre el **trozo completo** que contiene el short; con `fullSegment: false`, el segundo exacto del clip. |
| `shorts.askTutor(studentId, { courseId, lessonId? }, shortId)` | «Preguntar al tutor»: `{ screen: 'tutor', courseId, lessonId, shortId, segmentId }`, el destino de la pantalla del tutor con el contexto del short. |

El módulo exporta además el helper puro `adjacentShort(feed, shortId, 1 \| -1)`: el siguiente o el anterior del feed ya cargado, y `null` en los extremos. No es una operación del servicio: no recibe `studentId` ni es `async` porque no toca el almacén, igual que `secondsToMMSS`.

**`Feed`:** `{ scope: 'lesson'|'course', course: { id, title }, lesson: { id, title }|null, items: FeedItem[], shortId, index, total }`.
`shortId` es el short en el que se quedó el alumno (el primero si aún no hay nada guardado) y `index` su posición, o `-1` si el feed está vacío.

**`FeedItem`:** `{ shortId, lessonId, lessonTitle, moduleId, moduleTitle, youtubeId, start, end, durationSeconds, title, kind, reason, index, clipIndex, clipCount }`.
`clipIndex`/`clipCount` son el número de clip dentro de su lección («Clip 2 de 5»). `title` y `reason` salen del catálogo: **no hay `code`**, el catálogo no lo tiene.

El feed de lección exige inscripción (lo valida Cursos). El de curso es de solo lectura, pero guardar un short en él pide inscripción.

### Cómo se pasa deslizando

- `FlatList` **vertical** con `pagingEnabled` y una tarjeta por pantalla; `initialScrollIndex={feed.index}` para abrir en el short guardado, junto con `getItemLayout` (cada tarjeta mide el alto de la pantalla): sin él, `FlatList` no sabe dónde está ese índice y no salta.
- Al terminar el gesto (`onMomentumScrollEnd`), calcula el índice visible y llama a `moveTo` con `feed.items[índice].shortId`. Espera a que termine antes de pintar de nuevo.
- `adjacentShort(feed, shortId, 1 | -1)` (importado del módulo, sin `await`) da el siguiente y el anterior (para botones o para saber cuándo termina: `null`).
- En cada tarjeta: el vídeo de YouTube entre `start` y `end` (`initialPlayerParams={{ start, end, controls: false }}`), debajo `title` y `reason`, el contador `clipIndex`/`clipCount`, y los botones «Ver en el vídeo» y «Preguntar al tutor».
- Al salir del feed, Lección reanuda con `courses.getLessonTarget(..., 'shorts')`, que devuelve este mismo `shortId`.

## Código | Cuándo ocurre

| Código | Cuándo ocurre |
| --- | --- |
| `SHORT_NOT_FOUND` | El `shortId` no existe o pertenece a otra lección de la pedida. Viene de `ShortsError`. |
| `INVALID_STEP` | `adjacentShort` recibió un paso distinto de `1` o `-1`. |
| `NOT_ENROLLED` | Sin inscripción: no abre el feed de una lección ni se guarda un short (`CoursesError`). |
| `LESSON_NOT_FOUND` | La lección del feed no existe (`CoursesError`). |
| `COURSE_NOT_FOUND` | El curso no es el del catálogo (`CoursesError`). |
| `INVALID_STUDENT` | El `studentId` está vacío (`CoursesError`). |
| `STORAGE_ERROR` | El almacén de Cursos no responde. Conserva la última vista y ofrece reintentar (`CoursesError`). |

`ShortsError.code` está en mayúsculas y su mensaje, en español, como en el resto de módulos.

## Datos, privacidad y coste

Lee los 51 shorts del catálogo empaquetado en la app: funciona sin red. Guarda solo el `segmentId` del short en el progreso del alumno, en el mismo almacén que Cursos (AsyncStorage o nuestra API), y solo para el alumno del token. No envía nada a ninguna IA: «Preguntar al tutor» devuelve un destino de pantalla, no una petición, y el nombre, el usuario y el `studentId` no salen del dispositivo. El coste de inferencia es **0 € por alumno y mes**. [Privacidad en la SPEC](../../SPEC.md#6-modelo-de-datos-y-flujo-hacia-la-ia)

## Cómo comprobarlo

Desde la raíz, con Node 22.15 o superior:

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/shorts/shorts.test.mjs
node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
```

Las 9 pruebas de `tests/shorts` comprueban: los 51 shorts repartidos entre las 15 lecciones (de 1 a 6 cada una) y que todos llevan `title`, `kind` y `reason` sin `code`; el feed de la `1.2` con sus 6 clips en orden; el feed del curso recorrido de principio a fin con `adjacentShort` y el salto de lección; el guardado y la reanudación tras reabrir el almacén, sin tocar a otro alumno; «Ver en el vídeo» con y sin `fullSegment`; «Preguntar al tutor»; y los errores de short inexistente, lección inexistente y sin inscripción.

Con la red aislada en Linux: `unshare --user --map-root-user --net <comando>`. En Expo Go, abre el feed desde Lección («Ver en shorts») y desliza con el pulgar: comprueba que cambia el clip, que se guarda cuál era y que al volver y reabrir la app continúa en el mismo.
