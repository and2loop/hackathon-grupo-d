# Recursos del código

Índice de lo que ya existe, para usarlo sin leer el código. Cada módulo tiene un README con los detalles: formas exactas, errores y ejemplos.
**Si añades o cambias una función exportada, actualiza esta página en el mismo PR.**

| Módulo | Para qué | README | Pruebas |
| --- | --- | --- | --- |
| `src/data/catalog.js` | Leer el curso: lecciones, tramos, shorts, preguntas y transcripciones | [src/data/README.md](../src/data/README.md) | `tests/data` (banco) |
| `src/cursos` | Inscripción, progreso, marcadores y "continuar" (la base de los demás) | [src/cursos/README.md](../src/cursos/README.md) | `tests/cursos` |
| `src/inicio` | Pantalla Inicio: tarjeta de continuar y cursos para descubrir | [src/inicio/README.md](../src/inicio/README.md) | `tests/inicio` |
| `src/leccion` | Pantalla Lección: ficha, vídeo, shorts, entrada al test y avanzar | [src/leccion/README.md](../src/leccion/README.md) | `tests/leccion` |
| `src/shorts` | Pantalla Shorts: feed que se pasa deslizando, «ver en el vídeo» y «preguntar al tutor» | [src/shorts/README.md](../src/shorts/README.md) | `tests/shorts` |
| `src/test` | Test de la lección, corrección y guardado del intento | [src/test/README.md](../src/test/README.md) | `tests/test` |
| `src/perfil` | Pantalla Perfil: métricas, privacidad y borrado, avisos y nombre | [src/perfil/README.md](../src/perfil/README.md) | `tests/perfil` |

## Montar los servicios

Se crean una sola vez y comparten **la misma instancia de Cursos**. Todas las llamadas reciben primero el `studentId` opaco del alumno.

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';
import { createHomeService } from './src/inicio/index.js';
import { createLessonService } from './src/leccion/index.js';
import { createShortsService } from './src/shorts/index.js';
import { createAsyncStorageProfileStore, createProfileService } from './src/perfil/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));
export const home = createHomeService(courses);
export const lesson = createLessonService(courses);
export const shorts = createShortsService({ courses, lesson });
export const profile = createProfileService({ courses, profileStore: createAsyncStorageProfileStore(AsyncStorage) });
```

El único curso es `java-desde-0` (4 módulos, 15 lecciones).

Así está hoy, guardando en el móvil. Cuando se fusione la rama `Cuentas`, se cambian los dos almacenes de AsyncStorage por los HTTP (`createHttpProgressStore`, `createHttpProfileStore`) y el `studentId` sale del login. Nada más cambia.

## Catálogo · `src/data/catalog.js`

Generado por el pipeline del catálogo: **no se edita a mano**.

| Export | Devuelve |
| --- | --- |
| `course`, `catalog` | El curso y el manifest completo |
| `findLesson(lessonId)` | La lección (`id`, `title`, `video.youtubeId`, `video.duration`, `sections`, `shorts`, `questions`) |
| `findModuleOfLesson(lessonId)` | Su módulo |
| `getNextLesson(lessonId)` | La lección siguiente o `undefined` |
| `getSegments(lessonId)` | Los tramos de la lección, en orden |
| `findSegment(segmentId)` | `{ segment, section, lesson, module }`; sirve para comprobar que un tramo existe |
| `getShorts(lessonId)` | Los shorts de la lección, en orden de vídeo |
| `getAllShorts()` | Todos los shorts del curso, cada uno con `lessonId` (para un feed) |
| `findShort(shortId)` | `{ short, lesson, module }` |
| `getShortSegment(short)` | El tramo completo que contiene el short ("ver completo") |
| `getQuestionTarget(question)` | El tramo que explica una pregunta (adónde mandar al alumno si falla) |
| `getQuestions(lessonId)` | El banco completo de la lección: preguntas clave y de Repaso |
| `getTestSlots(lessonId)` | El test fijo: 8 listas (clave 1–8), cada una con sus 3 variantes; `[]` en la 1.1 |
| `findQuestion(questionId)` | `{ question, lesson, module }`; para el historial, Repaso y la API |
| `loadTranscript(lessonId)` | `{ sentences: [{ i, start, end, text }] }`, carga perezosa |
| `secondsToMMSS(seconds)` | `"MM:SS"` o `"H:MM:SS"` |
| `youtubeUrl(youtubeId, start)` | URL de YouTube que empieza en ese segundo |

**Tipos:** `Segment` (tramo de 30–90 s, con `title` y `explanation`), `Short` (`segmentId`, `start`, `end`, `title`, `kind`, `reason`) y `Question` (`id`, `prompt`, `options`, `correct`, `segmentId`, `explanation`, `testSlot`: 1–8 si es clave, `null` si es solo de Repaso). `schemaVersion` vale 3.

## Cursos · `createCoursesService(store)`

| Método | Devuelve |
| --- | --- |
| `enrollCourse(studentId, courseId)` | Resumen del curso (`CourseSummary`); repetirlo no borra nada |
| `listMyCourses(studentId)` | `{ active, completed }`, listas de `CourseSummary` (`status`, `completedLessons`, `totalLessons`, `progressLabel`…) |
| `getCourseOutline(studentId, courseId)` | Resumen + `modules[].lessons[]` con `status`; `null` sin inscripción |
| `getResumeTarget(studentId, courseId, 'video'\|'shorts')` | Dónde seguir: `{ courseId, lessonId, mode, positionSeconds }` o `{ …, segmentId }` |
| `getLessonTarget(studentId, courseId, lessonId, playback)` | `{ target, status }` de una lección concreta (solo lectura) |
| `saveLessonPosition(studentId, courseId, lessonId, checkpoint)` | Guarda el marcador: `{ mode: 'video', positionSeconds }` o `{ mode: 'shorts', segmentId: short.id }` |
| `completeLesson(studentId, courseId, lessonId)` | Resumen + `nextLessonId` (`null` al terminar el curso) |

- **Almacén:** `createAsyncStorageProgressStore(AsyncStorage)`. Para las pruebas, `tests/cursos/file-storage.mjs`.
- **Errores (`CoursesError.code`):** `INVALID_STUDENT`, `COURSE_NOT_FOUND`, `LESSON_NOT_FOUND`, `INVALID_MODE`, `INVALID_POSITION`, `INVALID_SEGMENT`, `NOT_ENROLLED`, `STORAGE_ERROR`.

## Inicio · `createHomeService(courses)`

| Método | Devuelve |
| --- | --- |
| `getHome(studentId)` | `{ continuation, discovery }`. `continuation` trae curso, lección, `positionSeconds`, `durationSeconds` y `remainingSeconds`, o es `null`. `discovery` trae `newCourses`, `trending`, `promoted` y `explore` |
| `startCourse(studentId, courseId)` | Inscribe y devuelve el destino de vídeo |
| `continueCourse(studentId, courseId)` | El destino de vídeo actual (lo mismo que `courses.getResumeTarget(…, 'video')`) |

## Lección · `createLessonService(courses)`

Los `ids` son `{ courseId, lessonId }`.

| Método | Devuelve |
| --- | --- |
| `loadLesson(studentId, selection)` | La ficha: `course`, `module`, `lesson` (con `status` y `video`), `positionSeconds`, `target`, `sections` (cada una con su segundo), `shorts` y `test` (`{ available, count }`) |
| `savePosition(studentId, { courseId, lessonId, ...checkpoint })` | Guarda el segundo de vídeo o el short |
| `videoFromShort(studentId, ids, shortId, { fullSegment })` | Destino de vídeo desde un short: el clip exacto, o el tramo entero con `fullSegment: true` |
| `openTest(studentId, ids, 'before_video'\|'after_video')` | `{ available, count, target }`; `target.screen = 'test'` |
| `reviewQuestion(studentId, ids, segmentId)` | Destino de vídeo al inicio del tramo de una pregunta fallada, con `segmentTitle` |
| `finishVideo(studentId, ids)` | `{ progress, test, canConfirm }` |
| `confirmAndContinue(studentId, ids, 'video_finished'\|'test_passed')` | Marca la lección como hecha y devuelve `nextLessonId` y `nextTarget` |

También reexporta `secondsToMMSS` y `CoursesError`.
**Errores (`LessonError.code`):** los de Cursos más `REVIEW_SEGMENT_NOT_FOUND`, `INVALID_TEST_ENTRY` e `INVALID_CONFIRMATION`.

## Shorts · `createShortsService({ courses, lesson })`

Feed de clips que se pasa deslizando. [Contrato de Shorts](../src/shorts/README.md)

| Método | Devuelve |
| --- | --- |
| `loadFeed(studentId, { courseId, lessonId? })` | `Feed` con `scope`, `course`, `lesson`, `items`, `shortId`, `index` y `total`. Con `lessonId`, los clips de esa lección; sin él, los 51 del curso |
| `moveTo(studentId, { courseId, lessonId?, shortId })` | Guarda en qué short iba el alumno y devuelve su `FeedItem` |
| `videoFromShort(studentId, ids, shortId, { fullSegment? })` | Destino de vídeo del trozo completo del short (por defecto) o de su segundo exacto |
| `askTutor(studentId, { courseId, lessonId? }, shortId)` | `{ screen: 'tutor', courseId, lessonId, shortId, segmentId }` |

El módulo exporta el helper puro `adjacentShort(feed, shortId, 1 \| -1)`: siguiente o anterior del feed cargado, `null` en los extremos. Síncrono y sin `studentId` porque no toca el almacén.

Cada `FeedItem` trae `title`, `kind`, `reason`, `start`, `end`, `youtubeId`, `clipIndex` y `clipCount` (y nada de `code`). El feed de lección exige inscripción; el de curso es de solo lectura, pero guardar pide inscripción. **Errores (`ShortsError.code`):** `SHORT_NOT_FOUND`, `INVALID_STEP`; el resto los propaga Cursos.

## Test · `createTestService({ lesson, attempts })`

| Método | Devuelve |
| --- | --- |
| `startAttempt(studentId, ids, entry)` | Sesión con destino y ocho tarjetas barajadas. Devuelve `null` si la lección carece de test |
| `answerQuestion(studentId, session, questionId, optionIndex)` | Corrección, explicación y etiqueta «Ver MM:SS» si falla |
| `reviewQuestion(studentId, session, questionId)` | Destino de vídeo al tramo explicativo del fallo |
| `getAttempt(studentId, session)` | Tarjetas y respuestas corregidas al volver de repasar |
| `submitAttempt(studentId, session)` | Intento guardado, aprobado con seis aciertos y avance de Lección si aprueba |

`createHttpAttempts(enviar)` usa el transporte autenticado de Cursos y Perfil. Lee `{ status, body, etag }` y devuelve el intento de `POST /intentos` o la lista de `GET /intentos` cuando el estado es 2xx. En caso de error, conserva el código y el mensaje que devuelve la API. Pasa la misma instancia a Test como `attempts` y a Perfil como `assessments`. [Contrato de Test](../src/test/README.md)

## Perfil · `createProfileService({ courses, profileStore, identity?, assessments?, certificates?, tutor? })`

| Método | Devuelve |
| --- | --- |
| `getProfile(studentId)` | `{ identity, summary, sections }`: nombre e iniciales, cursos, lecciones hechas y `accuracy.percentage` (`null` si no hay tests) |
| `getCertificates(studentId)` | `{ status, items, message }` |
| `getPrivacy(studentId)` | `{ data, deletionScopes, preserved, ai }`: qué se guarda, para qué y quién lo recibe |
| `deletePrivacyData(studentId, scopes)` | Borra por alcance (`['profile']`, `['tutor']`…) y devuelve el resultado de cada uno |
| `getNotifications` / `setNotifications(studentId, enabled)` | Preferencia de avisos (el envío real no existe) |
| `getAccountSettings(studentId)` | `{ identity, canEditDisplayName, accountMessage }` |
| `setDisplayName(studentId, name)` / `resetDisplayName(studentId)` | Cambia o restablece el nombre visible local |

- **Almacén:** `createAsyncStorageProfileStore(AsyncStorage)`.
- **Certificados:** 480 no emite certificados (ronda de preguntas). La interfaz no muestra la entrada `certificates` de `sections` y no se le pasa proveedor.
- **Errores:** `ProfileError` (detalle en su README).

## Puntos de conexión pendientes

Lo que los servicios de arriba ya esperan de las piezas que faltan. Si construyes una, cumple esto y no tendrás que tocar los demás.

| Pieza nueva | Tiene que ofrecer | Lo usa |
| --- | --- | --- |
| **Banco de preguntas** (hecho) | `questions` de cada lección en `manifest.json`: `{ id: "1.2-q1", prompt, options, correct, segmentId, explanation, testSlot }`. Son 24–30 por lección, en 14 lecciones; la 1.1 no tiene banco. Test fijo: 8 claves (`testSlot` 1–8) con 3 variantes cada una, que comparten tramo. El resto (`testSlot: null`) es para Repaso. Detalle en [src/data/README.md](../src/data/README.md) | Lección, Test, Repaso |
| **Test de la lección** | La interfaz conecta el [servicio de Test](../src/test/README.md) al destino de Lección y conserva la sesión al abrir el tramo de un fallo | Lección e interfaz |
| **Intentos de test** | El adaptador de Test y Perfil consume `POST /intentos` y `GET /intentos`. Faltan las rutas en el servidor de Cuentas (ver el apartado [Intentos](#intentos-un-solo-formato)) | Test, Repaso y Perfil |
| **Test de repaso** | Saca preguntas de `getQuestions(lessonId)` de las lecciones elegidas, también las variantes de las clave, empezando por las que el alumno falló. Sin IA | Repaso |
| **Tutor** | Un objeto `tutor` con `deleteHistory(studentId)` → `'deleted'` o `'empty'` (idempotente) | Perfil (borrado) |
| **Identidad** (opcional) | `identity.getIdentity(studentId)` → `{ studentId, displayName, joinedAt? }` | Perfil (cabecera) |
| **Almacenes HTTP** (rama `Cuentas`) | `createHttpProgressStore(enviar)` y `createHttpProfileStore(enviar)` con la misma forma que los de AsyncStorage (`read`, `update` y, en el perfil, `remove`). `update` lee de la API, aplica la función de cambio en el móvil y envía el resultado. Una escritura por clave a la vez, como el de AsyncStorage | Cursos y Perfil, sin cambiar nada más |
| **Analítica** (`src/analitica`) | `analytics.track({ tipo, lessonId, segmentId?, questionId? })`, sin `studentId`. Tipos: `repaso`, `leccion_saltada` y, si da tiempo, `tramo_visto`, `tramo_saltado` y `short_visto` | La interfaz tras `lesson.reviewQuestion` (`repaso`) y tras `confirmAndContinue(…, 'test_passed')` con el test hecho antes del vídeo (`leccion_saltada`). Los `fallo` no pasan por aquí: los suma la API al recibir cada intento, para no contarlos dos veces |

## API (pendiente) · `api/`

Servidor Node pequeño con SQLite (`node:sqlite`). Es la única pieza con red y la única que habla con el modelo del tutor digital (por definir; si es externo, guarda su clave). El alumno se saca siempre del token, nunca de la URL. Así es el contrato previsto:

| Ruta | Recibe | Devuelve |
| --- | --- | --- |
| `POST /registro` | `{ usuario, contraseña, nombre }` | `{ token, studentId, nombre }`. La contraseña se guarda cifrada con `scrypt` |
| `POST /login` | `{ usuario, contraseña }` | `{ token, studentId, nombre }` |
| `GET` / `PUT /progreso/:courseId` | El token en la cabecera `Authorization`; en `PUT`, el `CourseProgress` completo | El `CourseProgress` del alumno del token (`null` si no hay) |
| `GET` / `PUT` / `DELETE /perfil` | Igual, con `ProfileSettings` | Los ajustes del alumno del token |
| `POST /intentos` | `{ kind: 'lesson'\|'review', lessonId, entry, answers: [{ questionId, chosen }] }` | El `Attempt` guardado. La API corrige cada respuesta con el catálogo (`findQuestion`), no se fía del móvil, guarda el intento del alumno del token y suma un evento `fallo` anónimo en el tramo de cada respuesta mal |
| `GET /intentos` | `?lessonId=` opcional | Los `Attempt` del alumno del token, del más reciente al más antiguo |
| `POST /tutor` | `{ lessonId, mensajes }` (los 4 últimos, sin datos del alumno) | `{ respuesta, tramos }`, con los `segmentId` citados para pintar "Ver MM:SS" |
| `POST /eventos` | `[{ tipo, lessonId, segmentId?, questionId? }]` | `{ guardados }`. La API añade el día y suma en SQLite: `(dia, lessonId, segmentId, tipo, cuenta)` |
| `GET /estadisticas` | `?desde=AAAA-MM-DD` opcional | Tramos más fallados (con título y minuto, sacados del catálogo) y lecciones más saltadas. No devuelve totales por debajo de 5 |
| `GET /panel` | — | Página web del panel de tutores, que lee `/estadisticas` |

### Intentos: un solo formato

Un **intento** es un test que ha hecho un alumno. Lo guarda la API (SQLite) y lo leen Perfil, Test y Repaso. **El formato es el mismo en la API y en la app**, el que ya usa Perfil, así que no hace falta traducir nada:

```js
/** @typedef {Object} Attempt
 * @property {string} id
 * @property {string} studentId          El alumno del token (Perfil lo comprueba)
 * @property {'finalized'} status        Solo se guardan tests terminados
 * @property {'lesson'|'review'} kind    Test de la lección o test de repaso
 * @property {string|null} lessonId      La lección del test; null en un repaso, que puede mezclar lecciones
 * @property {'before_video'|'after_video'|null} entry  Solo en el test de la lección
 * @property {string} createdAt          Fecha ISO
 * @property {number} correctAnswers     Aciertos
 * @property {number} evaluatedAnswers   Preguntas respondidas
 * @property {{questionId: string, chosen: number, correct: boolean}[]} answers
 *   chosen: índice de la opción elegida en el orden del catálogo (si la app baraja, deshace el barajado al enviar)
 */
```

- **Perfil** suma `correctAnswers` y `evaluatedAnswers` para el % de aciertos.
- **Repaso** saca de `answers` las preguntas con `correct: false` ("primero las que fallé") y el historial.
- **La API** no guarda las preguntas, solo sus ids: el enunciado y las opciones se recuperan del catálogo con `findQuestion(id)`.

Las pruebas de Cursos usan un cargador (`tests/cursos/catalog-loader.mjs`) que **prohíbe cargar transcripciones**. El tutor sí las necesita: usad vuestro propio cargador. El banco de preguntas no: va en `manifest.json`.
