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
| `src/certificados` | Lista, emisión y detalle de la credencial del alumno | [src/certificados/README.md](../src/certificados/README.md) | `tests/certificados` |
| `src/perfil` | Pantalla Perfil: métricas, privacidad y borrado, avisos y nombre | [src/perfil/README.md](../src/perfil/README.md) | `tests/perfil` |
| `src/tutor` | Tutor digital: historial en el móvil, pregunta a la API y borrado desde Perfil | [src/tutor/README.md](../src/tutor/README.md) | `tests/tutor` |
| `src/analitica` | Cola anónima persistente, envío en lote y reintentos | [src/analitica/README.md](../src/analitica/README.md) | `tests/analitica` |
| `src/repaso` | Test de repaso: genera preguntas del banco (los fallos primero) y guarda el intento | [src/repaso/README.md](../src/repaso/README.md) | `tests/repaso` |
| `api/` | Cuentas, progreso, intentos, certificados, tutor digital, estadísticas y resumen semanal de tutores en SQLite | [api/README.md](../api/README.md) | `tests/cuentas`, `tests/analitica`, `tests/resumen` y `tests/tutor` |
| `app/` | App móvil Expo (React Native + Expo Router): 8 pantallas, sesión, servicios y componentes comunes | [app/README.md](../app/README.md) | `npx expo export --platform android` |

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

El tutor se añade con el mismo transporte autenticado: `createTutorService({ store: createAsyncStorageConversationStore(AsyncStorage), send })` y entra en Perfil como `tutor`. [Contrato del tutor](../src/tutor/README.md)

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
| `completeLesson(studentId, courseId, lessonId, onCompleted?)` | Resumen + `nextLessonId` (`null` al terminar el curso). Llama a `onCompleted` después de guardar la primera finalización |

- **Almacenes:** `createAsyncStorageProgressStore(AsyncStorage)` y `createHttpProgressStore(enviar)`. Para las pruebas locales, `tests/cursos/file-storage.mjs`.
- **Errores (`CoursesError.code`):** `INVALID_STUDENT`, `COURSE_NOT_FOUND`, `LESSON_NOT_FOUND`, `INVALID_MODE`, `INVALID_POSITION`, `INVALID_SEGMENT`, `NOT_ENROLLED`, `STORAGE_ERROR`.

## Inicio · `createHomeService(courses)`

| Método | Devuelve |
| --- | --- |
| `getHome(studentId)` | `{ continuation, discovery }`. `continuation` trae curso, lección, `positionSeconds`, `durationSeconds` y `remainingSeconds`, o es `null`. `discovery` trae `newCourses`, `trending`, `promoted` y `explore` |
| `startCourse(studentId, courseId)` | Inscribe y devuelve el destino de vídeo |
| `continueCourse(studentId, courseId)` | El destino de vídeo actual (lo mismo que `courses.getResumeTarget(…, 'video')`) |

## Lección · `createLessonService(courses, { analytics }?)`

Los `ids` son `{ courseId, lessonId }`.

| Método | Devuelve |
| --- | --- |
| `loadLesson(studentId, selection)` | La ficha: `course`, `module`, `lesson` (con `status` y `video`), `positionSeconds`, `target`, `sections` (cada una con su segundo), `shorts` y `test` (`{ available, count }`) |
| `savePosition(studentId, { courseId, lessonId, ...checkpoint })` | Guarda el segundo de vídeo o el short |
| `videoFromShort(studentId, ids, shortId, { fullSegment })` | Destino de vídeo desde un short: el clip exacto, o el tramo entero con `fullSegment: true` |
| `openTest(studentId, ids, 'before_video'\|'after_video')` | `{ available, count, target }`; `target.screen = 'test'` |
| `reviewQuestion(studentId, ids, segmentId)` | Destino de vídeo al inicio del tramo de una pregunta fallada, con `segmentTitle` |
| `finishVideo(studentId, ids)` | `{ progress, test, canConfirm }` |
| `confirmAndContinue(studentId, ids, 'video_finished'\|'test_passed')` | Marca la lección como hecha y devuelve `nextLessonId` y `nextTarget`. Al recibir `entry: 'before_video'` puede registrar un salto |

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

## Repaso · `createRepasoService({ attempts, random })`

| Método | Devuelve |
| --- | --- |
| `listLessons(studentId)` | Lecciones con banco, en orden de temario: `{ lessonId, title, moduleId, moduleTitle, total }[]` |
| `startReview(studentId, { courseId, lessonIds, count })` | Test con `{ kind: 'review', lessonIds, questions: [{ id, prompt, options }] }`: primero los fallos (más reciente primero), luego las no vistas y al final las vistas |
| `answerReview(studentId, session, questionId, optionIndex)` | Corrección con explicación y «Ver MM:SS» si falla (`null` si acierta) |
| `reviewQuestion(studentId, session, questionId)` | Destino de vídeo del fallo: `{ lessonId, mode: 'video', positionSeconds, segmentTitle }` |
| `submitReview(studentId, session)` | Intento guardado (`kind: 'review'`, `lessonId: null`) y `{ correct, total, percentage }`; solo envía una vez |
| `history(studentId)` | Repasos anteriores con nota y `failed: [{ questionId, prompt, lessonId, segmentId, reviewLabel }]` |

Usa el mismo `attempts` que Test y Perfil (`createHttpAttempts`). `count` entre 1 y `MAXIMO_PREGUNTAS` (30); sin IA (0 €) y sin tocar el progreso. Si `GET /intentos` falla, el generador sigue sin prioridad de fallos. [Contrato de Repaso](../src/repaso/README.md)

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

- **Almacenes:** `createAsyncStorageProfileStore(AsyncStorage)` y `createHttpProfileStore(enviar)`. Perfil lee la propiedad opcional `privacy` de su almacén y de Cursos. `src/almacenamiento/privacy.js` contiene las descripciones compartidas `asyncStoragePrivacy` y `academyApiPrivacy`.
- **Certificados:** inyecta `createHttpCertificates(send)` en Perfil para mostrar la sección. `profile.getCertificates(studentId)` devuelve la lista con ID, título y día de emisión. El detalle propio se abre desde esa lista.
- **Errores:** `ProfileError` (detalle en su README).

## Certificados · `createHttpCertificates(send)`

| Método | Devuelve |
| --- | --- |
| `listIssuedCertificates(studentId)` | Lista de certificados para Perfil. |
| `getCertificate(studentId, id)` | Ficha privada con nombre y apellidos, curso, fechas de finalización y emisión, edición, estado y clave pública. |
| `obtainCertificate(studentId, courseId)` | Ficha emitida o existente, o las lecciones pendientes de acreditar. |

- `createCertificatesService(db, { storage })` registra la primera finalización con `trackCompletion` y emite, lista y consulta credenciales. `revoke(id)` y `replace(id, nombre)` se usan desde la herramienta de 480.
- `createCompanyRegistry(db)` registra empresas, administra vínculos y permite al emisor acreditar el nombre completo y buscar certificados por cuenta. `createCompanyCertificatesService(db).verify(studentId, codigo)` valida la firma Ed25519 con la clave pública que compartió el titular y devuelve la ficha para cotejo.
- `migrarCertificados(db)` crea el registro al abrir la base. `createCertificateRoutes` integra las rutas del alumno y de empresa con la sesión de Cuentas. `accounts.login(datos, comprobarAcceso?)` comprueba el permiso empresarial antes de crear la sesión.
- [Contrato del adaptador](../src/certificados/README.md) · [Rutas y operación interna](../api/README.md#certificados-de-curso-y-verificación-empresarial)

## Tutor · `createTutorService({ store, send })`

| Método | Devuelve |
| --- | --- |
| `history(studentId)` | La conversación completa: `{ role: 'user'\|'assistant', text, citations? }[]` |
| `ask(studentId, { lessonId, question })` | `{ answer, citations, usage, messages }`; `citations` son los tramos citados (`{ segmentId, seconds, label: 'Ver 03:12' }`) y `usage` lleva `remaining` para pintar las preguntas que quedan hoy. Guarda el intercambio en el móvil |
| `deleteHistory(studentId)` | `'deleted'` o `'empty'`; es lo que espera Perfil |

- **Almacén:** `createAsyncStorageConversationStore(AsyncStorage)` guarda la conversación **en el móvil**; la API solo cuenta mensajes por alumno y día. La pregunta va con los últimos 4 mensajes (`MAXIMO_MENSAJES`), sin nombre ni `studentId`.
- **Errores:** `TutorError` con `QUESTION_EMPTY`, `QUESTION_TOO_LONG`, `INVALID_TUTOR_CONTEXT`, `LESSON_NOT_FOUND`, `TUTOR_LIMIT` (20 al día), `MODEL_NOT_DEFINED`, `TUTOR_HTTP_ERROR` y `STORAGE_ERROR`.
- El modelo vive en la API (`POST /tutor`); para la demo es extractivo y no cuesta nada. Detalle en su README.

## Puntos de conexión

Todas las piezas están conectadas en `app/src/servicios.js` y en las pantallas de `app/src/app/`. Queda el detalle de lo que ofrece cada contrato:

| Pieza | Qué ofrece | Lo usa |
| --- | --- | --- |
| **Banco de preguntas** (hecho) | `questions` de cada lección en `manifest.json`: `{ id: "1.2-q1", prompt, options, correct, segmentId, explanation, testSlot }`. Son 24–30 por lección, en 14 lecciones; la 1.1 no tiene banco. Test fijo: 8 claves (`testSlot` 1–8) con 3 variantes cada una, que comparten tramo. El resto (`testSlot: null`) es para Repaso. Detalle en [src/data/README.md](../src/data/README.md) | Lección, Test, Repaso |
| **Test de la lección** (hecho) | [Servicio de Test](../src/test/README.md) conectado en `app/src/app/test/[lessonId].js`; conserva la sesión al abrir el tramo de un fallo en Lección | Lección e interfaz |
| **Test de repaso** (hecho) | [Servicio de Repaso](../src/repaso/README.md) conectado en `app/src/app/(tabs)/repaso.js`: lecciones con banco, generador con los fallos primero e historial | Interfaz de Repaso |
| **Tutor digital** (hecho) | `src/tutor` conectado en `app/src/componentes/tutor/Chat.js` (pestaña Repaso y `/tutor`) y en Perfil (`deleteHistory(studentId)` → `'deleted'` o `'empty'`) | Perfil y chat del tutor |
| **Identidad** (hecho) | `servicios.js` pasa a Perfil el nombre de la sesión (`displayName`, solo lectura; editarlo queda por definir) | Perfil (cabecera y Ajustes) |

## Analítica · `createAnalyticsService({ storage, enviar, crearIdDeLote })`

| Método | Devuelve |
| --- | --- |
| `track({ tipo, lessonId, segmentId?, questionId? })` | Promesa que se cumple al encolar un evento validado, sin `studentId` |
| `flush()` | `{ guardados }` tras enviar los pendientes en lotes. Se puede llamar al recuperar la conexión |

Conecta la cola a Lección para que `reviewQuestion` y `confirmAndContinue` encolen los repasos y saltos. La interfaz puede registrar `tramo_visto`, `tramo_saltado` y `short_visto`. La API suma cada fallo al corregir el intento. [Contrato y transporte anónimo](../src/analitica/README.md)

## API · `api/`

Servidor Node con SQLite. El servidor identifica al alumno por el token de sesión. [Arranque, respuestas y errores](../api/README.md)

| Función | Devuelve |
| --- | --- |
| `abrirBaseDeDatos(ruta)` | Conexión SQLite con el esquema de Cuentas y Estadísticas |
| `abrirBaseDeDatosApi()` | Conexión al fichero de `API_DATABASE` o a `api/datos/academia.sqlite` |
| `enTransaccion(db, ejecutar)` | Resultado de una operación síncrona en una transacción SQLite |
| `createApiServer(db, { modelo, modeloResumen }?)` | Servidor HTTP de la API. `modelo` es el del tutor digital y `modeloResumen` el del resumen semanal; sin ellos usa los de demo, y con `null` la ruta se queda sin modelo |
| `createTutorService(db, modelo)` | `ask(studentId, datos)` valida, borra datos personales, limita 20 mensajes por alumno y día y llama al modelo |
| `crearModeloDemo()` | Modelo extractivo del tutor: responde con el título y el resumen del tramo que encaja y cita su `segmentId`. 0 € y sin claves |
| `crearModeloTutorDeepSeek` / `crearModeloResumenDeepSeek` / `conRespaldo` | Modelos opcionales con DeepSeek (`deepseek-chat`, `api/modelo-deepseek.js`) activados en `api/start.mjs` cuando existe `DEEPSEEK_API_KEY`, con respaldo automático al modelo local |
| `createAccountsService(db)` | Operaciones internas `register`, `login` y `authenticate`. La demo comparte `createAccount` y `verifyCredentials`, que operan sin abrir sesión |
| `createStudentStorage(db)` | Lectura y escritura de progreso y ajustes, y borrado de ajustes |
| `createAttemptsService(db)` | `saveAttempt(studentId, datos)` corrige, guarda y suma los fallos. `listAttempts(studentId, lessonId?)` lee el historial de ese alumno |
| `prepararCuentasDemo(db, credenciales)` | Crea los estados iniciales de las dos cuentas y conserva el avance cuando se repite. Se usa desde `node api/preparar-demo.mjs` |
| `prepararDemoCertificados(db, datos)` | Prepara la empresa de prueba, un alumno a 1 lección de completar Java (14/15 + 13/14 tests) y un administrador de empresa. Se usa desde `node api/preparar-certificados-demo.mjs` |
| `createStatisticsService(db)` | `guardarEventos(lote, idDeLote?)` valida y suma en SQLite. `consultar(desde?)` devuelve los dos rankings |
| `prepararEstadisticasDemo(db, hoy?)` | Carga una sola vez los recuentos de 1.200 alumnos simulados. Se usa desde `node api/preparar-estadisticas-demo.mjs` |
| `createSummaryService({ statistics, modelo })` | `generar(desde?)` → `{ periodo, tramos, texto }`. Toma los 3 tramos más fallados, añade el resumen del tramo y se lo pasa al modelo. Solo recuentos y datos del catálogo |
| `etiqueta(datos)` | Versión de un registro para la cabecera HTTP `ETag` |
| `createHttpRecords(enviar)` | Operaciones comunes de los almacenes HTTP con escrituras en cola por alumno y ruta |

### Rutas de la API

| Ruta | Recibe | Devuelve |
| --- | --- | --- |
| `POST /registro` | `{ usuario, contraseña, nombre }` | `{ token, studentId, nombre }`. La contraseña se deriva con `scrypt` y sal |
| `POST /login` | `{ usuario, contraseña }` | `{ token, studentId, nombre }` |
| `GET` / `PUT /progreso/:courseId` | El token en la cabecera `Authorization`; en `PUT`, el `CourseProgress` completo | El `CourseProgress` del alumno del token (`null` si no hay) |
| `GET` / `PUT` / `DELETE /perfil` | En `PUT`, `ProfileSettings` | Los ajustes o `null` en lectura. En borrado, indica con un booleano si había ajustes |
| `POST /intentos` | `{ kind, lessonId, entry, answers: [{ questionId, chosen }] }` | El intento finalizado tras corregirlo y sumar sus fallos |
| `GET /intentos` | `?lessonId=` opcional | Los intentos del alumno del token, del más reciente al más antiguo |
| `POST /tutor` | `{ question, lessonId, messages? }` (los 4 últimos, sin datos del alumno) | `{ answer, citations, usage }`, con los `segmentId` citados para pintar "Ver MM:SS" |

### Rutas de Estadísticas

| Ruta | Recibe | Devuelve |
| --- | --- | --- |
| `POST /eventos` | Hasta 50 eventos anónimos y UUID opcional de lote | `{ guardados }`. La API añade el día UTC y suma en SQLite |
| `GET /estadisticas` | `?desde=AAAA-MM-DD` opcional y acceso local | Tramos más fallados con título y minuto, lecciones más saltadas y marca de simulación. Solo incluye grupos con al menos 5 eventos |
| `GET /resumen` | `?desde=AAAA-MM-DD` opcional y acceso local | `{ periodo, tramos, texto }`: los 3 tramos más fallados y el texto del modelo. Sin `desde`, los últimos 7 días. Con modelo de demo cuesta 0 € |
| `GET /panel` | Acceso local | Página web de tutores. Consulta `/estadisticas` cada dos segundos |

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
- **La API** guarda referencias a las preguntas. El enunciado y las opciones se recuperan del catálogo con `findQuestion(id)`. El intento privado y los incrementos de la tabla `recuentos` se guardan en una transacción. Cada fila del recuento tiene día UTC, lección, tramo, tipo y cuenta.

Las pruebas de Cursos usan un cargador (`tests/cursos/catalog-loader.mjs`) que **prohíbe cargar transcripciones**. El tutor sí las necesita y ya tiene el suyo (`tests/tutor/catalog-loader.mjs`), que además da a `require` el significado que tiene en Metro para cargar los JSON de las transcripciones. El banco de preguntas no las necesita: va en `manifest.json`.

## App Expo · `app/`

Interfaz móvil con Expo SDK 58 y Expo Router. [Guía y arranque](../app/README.md)

### Base y utilidades (`app/src/`)

| Fichero | Qué ofrece |
| --- | --- |
| `sesion.js` | `ProveedorSesion` y `useSesion()`: sesión actual, `studentId`, `servicios`, `entrar`, `registrarse` y `salir`. También `conexion` (`false` si la API no responde) y `aviso` (para Entrar). Si la API responde 401, cierra la sesión y vuelve a Entrar con «Tu sesión ha caducado» |
| `servicios.js` | `montarServicios(baseUrl, sesion, { onConexion, onSesionCaducada })`: monta `courses`, `home`, `lesson`, `shorts`, `test`, `repaso`, `tutor`, `profile` y `analytics` sobre la API |
| `navegacion.js` | `irALeccion`, `irATest`, `irAShorts`, `irATutor` y `abrirDestino` |
| `catalogo.js` | Reexporta del catálogo lo que usan las pantallas (`COURSE_ID`, `course`, `findLesson`, `findSegment`, `findShort`, `secondsToMMSS`) |
| `config.js` | Resuelve la URL de la API (`EXPO_PUBLIC_API_URL` o mismo equipo que Metro, puerto 3000) |
| `tema.js` | Colores, medidas y letras (con `lineHeight`) de la paleta «480 original» y estilo «Agrupado». `colores.progreso` es el verde 480 reforzado para barras y anillos sobre blanco |
| `haptica.js` | `vibrar(tipo)`: vibración suave (`toque`, `seleccion`, `exito`, `error`, `aviso`) con `expo-haptics`; en web no hace nada |

### Componentes comunes (`app/src/componentes/`)

| Fichero | Qué ofrece |
| --- | --- |
| `Pantalla.js` | Contenedor de pantalla con área segura, desplazamiento opcional y fondo común. `onRefrescar` + `cargando`: arrastrar para actualizar; `desplazableRef`: el `ScrollView` |
| `Boton.js` | Botón táctil (mínimo 48 px) con variantes principal, secundaria y peligro. Se hunde con muelle y vibra |
| `movimiento.js` | `Pulsable` (Pressable que se hunde con muelle y vibra), `Aparecer` (fundido corto al montarse), `animarLayout()`, `useNumeroAnimado`, `useProporcionAnimada` y `NATIVO` |
| `volumen.js` | `useVolumen()`: volumen y silencio comunes a todos los vídeos mientras la app está abierta |
| `Lista.js` | `Grupo` y `Fila` estilo iOS agrupado |
| `Estados.js` | `Cargando({ forma })`: silueta de carga de cada pantalla (`inicio`, `cursos`, `leccion`, `test`, `perfil`, `chat`, `tarjetas`); `Girando` (solo el arranque) y `ErrorConReintento` |
| `useCarga.js` | Hook de carga asíncrona con estado, error y `recargar` |
| `VideoYouTube.js` / `VideoYouTube.web.js` | Reproductor de YouTube por segundo de inicio y fin (`ref.irA`, `ref.tiempo`, `onTiempo`, `onFin`, `onEstado`, `onAlternar`, `duracion`). Oculta los controles de YouTube y monta `BarraVideo` abajo (importar sin extensión `.js`). En el móvil: antes del primer toque y durante los anuncios, los toques llegan a YouTube (Android solo arranca con un toque real, y así se puede pulsar «Saltar»); con el vídeo en marcha, una capa propia pausa y reanuda. Play, pausa y volumen pasan por un puente inyectado (`PUENTE_MENSAJES`). `onPantallaCompleta(activa)`: botón ⤢; amplía el mismo reproductor y gira a horizontal (`expo-screen-orientation`), sin recargarlo |
| `BarraVideo.js` | Barra propia de Play/Pausa, tiempo y progreso anti-adelanto (permite volver atrás, bloquea saltar adelante), volumen y pantalla completa, compartida por móvil y web. `fina`: versión de Shorts |

### Pantallas y componentes propios

| Área | Rutas (`app/src/app/`) | Componentes propios (`app/src/componentes/`) |
| --- | --- | --- |
| Acceso | `entrar.js`, `_layout.js`, `(tabs)/_layout.js` | — |
| Inicio y Cursos | `(tabs)/index.js`, `(tabs)/cursos.js`, `curso/[courseId].js` | `inicio/TarjetaVideo.js`, `cursos/AnilloAvance.js`, `cursos/TarjetaCurso.js`, `cursos/useCargaAlVolver.js` |
| Lección y Test | `leccion/[lessonId].js`, `test/[lessonId].js` | `leccion/Piezas.js`, `leccion/useMarcador.js`, `test/TarjetaPregunta.js`, `test/Piezas.js` (`Correccion`, `NotaFinal`, `ListaFallos`, `BotonMinuto`, `vibrarCorreccion`: comunes al test de la lección y al de repaso) |
| Shorts | `shorts.js` | `shorts/TarjetaShort.js`, `shorts/tipos.js` |
| Repaso y Tutor | `(tabs)/repaso.js`, `tutor.js` | `repaso/Segmentado.js` (también en Entrar), `repaso/Generador.js`, `repaso/TestDeRepaso.js`, `repaso/Historial.js`, `repaso/TestsDeRepaso.js`, `repaso/util.js`, `tutor/Chat.js` |
| Perfil y ajustes | `(tabs)/perfil.js`, `ajustes/privacidad.js`, `ajustes/notificaciones.js`, `ajustes/cuenta.js` | `perfil/Piezas.js`, `perfil/Subpantalla.js`, `perfil/useCargaAlEnfocar.js` |
