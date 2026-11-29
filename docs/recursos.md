# Recursos del código

Índice de lo que ya existe, para usarlo sin leer el código. Cada módulo tiene un README con los detalles: formas exactas, errores y ejemplos.
**Si añades o cambias una función exportada, actualiza esta página en el mismo PR.**

| Módulo | Para qué | README | Pruebas |
| --- | --- | --- | --- |
| `src/data/catalog.js` | Leer el curso: lecciones, tramos, shorts, preguntas y transcripciones | [src/data/README.md](../src/data/README.md) | — |
| `src/cursos` | Inscripción, progreso, marcadores y "continuar" (la base de los demás) | [src/cursos/README.md](../src/cursos/README.md) | `tests/cursos` |
| `src/inicio` | Pantalla Inicio: tarjeta de continuar y cursos para descubrir | [src/inicio/README.md](../src/inicio/README.md) | `tests/inicio` |
| `src/leccion` | Pantalla Lección: ficha, vídeo, shorts, entrada al test y avanzar | [src/leccion/README.md](../src/leccion/README.md) | `tests/leccion` |
| `src/perfil` | Pantalla Perfil: métricas, privacidad y borrado, avisos y nombre | [src/perfil/README.md](../src/perfil/README.md) | `tests/perfil` |
| `api/` | Registro, acceso, progreso y ajustes de Perfil en SQLite | [api/README.md](../api/README.md) | `tests/cuentas` |

## Montar los servicios

Se crean una sola vez y comparten **la misma instancia de Cursos**. Todas las llamadas reciben primero el `studentId` opaco del alumno.

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';
import { createHomeService } from './src/inicio/index.js';
import { createLessonService } from './src/leccion/index.js';
import { createAsyncStorageProfileStore, createProfileService } from './src/perfil/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));
export const home = createHomeService(courses);
export const lesson = createLessonService(courses);
export const profile = createProfileService({ courses, profileStore: createAsyncStorageProfileStore(AsyncStorage) });
```

El único curso es `java-desde-0` (4 módulos, 15 lecciones).

El ejemplo usa almacenamiento local. Para compartir el progreso entre dispositivos, monta los almacenes HTTP con el mismo transporte autenticado y usa el `studentId` de la sesión. [Montaje con la API](../api/README.md#conectar-los-almacenes-a-la-sesión)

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
| `loadTranscript(lessonId)` | `{ sentences: [{ i, start, end, text }] }`, carga perezosa |
| `secondsToMMSS(seconds)` | `"MM:SS"` o `"H:MM:SS"` |
| `youtubeUrl(youtubeId, start)` | URL de YouTube que empieza en ese segundo |

**Tipos:** `Segment` (tramo de 30–90 s, con `title` y `explanation`), `Short` (`segmentId`, `start`, `end`, `title`, `kind`, `reason`) y `Question` (`id`, `prompt`, `options`, `correct`, `segmentId`, `explanation`).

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

- **Almacenes:** `createAsyncStorageProgressStore(AsyncStorage)` y `createHttpProgressStore(enviar)`. Para las pruebas locales, `tests/cursos/file-storage.mjs`.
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

- **Almacenes:** `createAsyncStorageProfileStore(AsyncStorage)` y `createHttpProfileStore(enviar)`.
- **Errores:** `ProfileError` (detalle en su README).

## Puntos de conexión pendientes

Lo que los servicios de arriba ya esperan de las piezas que faltan. Si construyes una, cumple esto y no tendrás que tocar los demás.

| Pieza nueva | Tiene que ofrecer | Lo usa |
| --- | --- | --- |
| **Banco de preguntas** | `questions` de cada lección en `manifest.json`: `{ id: "1.2-q1", prompt, options, correct, segmentId, explanation }`, con 15–20 por lección y el `segmentId` existente | Lección (`test.count`), Test, Repaso |
| **Test de la lección** | Al aprobar, llamar a `lesson.confirmAndContinue(studentId, ids, 'test_passed')`. Si falla, `lesson.reviewQuestion(…, question.segmentId)` | Lección |
| **Test (resultados)** | Un objeto `assessments` con `listAttempts(studentId)` → `[{ id, studentId, status: 'finalized', correctAnswers, evaluatedAnswers }]`. En la app se monta sobre `GET /intentos` | Perfil (% de aciertos) |
| **Intentos de test** | Al terminar un test, `POST /intentos` con el contexto, los IDs de pregunta y las opciones elegidas. La API corrige con el catálogo | Test, Repaso (historial y "primero las que fallé") y Perfil |
| **Tutor** | Un objeto `tutor` con `deleteHistory(studentId)` → `'deleted'` o `'empty'` (idempotente) | Perfil (borrado) |
| **Identidad** (opcional) | `identity.getIdentity(studentId)` → `{ studentId, displayName, joinedAt? }` | Perfil (cabecera) |
| **Analítica** (`src/analitica`) | `analytics.track({ tipo, lessonId, segmentId?, questionId? })`, sin `studentId`. Tipos: `repaso`, `leccion_saltada` y, si da tiempo, `tramo_visto`, `tramo_saltado` y `short_visto` | La interfaz tras `lesson.reviewQuestion` (`repaso`) y tras `confirmAndContinue(…, 'test_passed')` con el test hecho antes del vídeo (`leccion_saltada`). Los `fallo` no pasan por aquí: los suma la API al recibir cada intento, para no contarlos dos veces |

## API · `api/`

Servidor Node con SQLite. El servidor identifica al alumno por el token de sesión. [Arranque, respuestas y errores](../api/README.md)

| Función | Devuelve |
| --- | --- |
| `abrirBaseDeDatos(ruta)` | Conexión SQLite con el esquema de Cuentas |
| `enTransaccion(db, ejecutar)` | Resultado de una operación síncrona en una transacción SQLite |
| `createApiServer(db)` | Servidor HTTP de la API |
| `createAccountsService(db)` | Operaciones internas `register`, `login` y `authenticate` |
| `createStudentStorage(db)` | Lectura y escritura de progreso y ajustes, y borrado de ajustes |
| `etiqueta(datos)` | Versión de un registro para la cabecera HTTP `ETag` |
| `createHttpRecords(enviar)` | Operaciones comunes de los almacenes HTTP con escrituras en cola por alumno y ruta |

### Rutas de Cuentas

| Ruta | Recibe | Devuelve |
| --- | --- | --- |
| `POST /registro` | `{ usuario, contraseña, nombre }` | `{ token, studentId, nombre }`. La contraseña se deriva con `scrypt` y sal |
| `POST /login` | `{ usuario, contraseña }` | `{ token, studentId, nombre }` |
| `GET` / `PUT /progreso/:courseId` | El token en la cabecera `Authorization`; en `PUT`, el `CourseProgress` completo | El `CourseProgress` del alumno del token (`null` si no hay) |
| `GET` / `PUT` / `DELETE /perfil` | En `PUT`, `ProfileSettings` | Los ajustes o `null` en lectura. En borrado, indica con un booleano si había ajustes |

### Rutas pendientes

| Ruta | Recibe | Devuelve |
| --- | --- | --- |
| `POST /intentos` | `{ kind, lessonId, entry, answers: [{ questionId, chosen }] }` | El intento que la API ha corregido con el catálogo |
| `GET /intentos` | `?lessonId=` opcional | Los intentos del alumno del token, del más reciente al más antiguo |
| `POST /tutor` | `{ lessonId, mensajes }` (los 4 últimos, sin datos del alumno) | `{ respuesta, tramos }`, con los `segmentId` citados para pintar "Ver MM:SS" |
| `POST /eventos` | `[{ tipo, lessonId, segmentId?, questionId? }]` | `{ guardados }`. La API añade el día y suma en SQLite: `(dia, lessonId, segmentId, tipo, cuenta)` |
| `GET /estadisticas` | `?desde=AAAA-MM-DD` opcional | Tramos más fallados (con título y minuto, sacados del catálogo) y lecciones más saltadas. No devuelve totales por debajo de 5 |
| `GET /panel` | — | Página web del panel de tutores, que lee `/estadisticas` |

### Intentos · un solo formato

Las rutas de intentos están pendientes de que el banco y `findQuestion` lleguen a `main`. El formato finalizado incluye `id`, `studentId`, `status: 'finalized'`, `kind`, `lessonId`, `entry`, `createdAt`, `correctAnswers`, `evaluatedAnswers` y `answers: [{ questionId, chosen, correct }]`. Perfil consume el historial directamente. [Contrato y recuento de fallos](../agents/cuentas-instrucciones.md#4-criterio-3--preparar-una-cuenta-a-mitad-del-curso-con-fallos-y-otra-nueva)

Las pruebas de Cursos usan un cargador (`tests/cursos/catalog-loader.mjs`) que **prohíbe cargar transcripciones**. El tutor y el banco de preguntas sí las necesitan: usad vuestro propio cargador.
