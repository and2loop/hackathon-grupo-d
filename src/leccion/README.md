# Integración de Lección · 480 Academy

La variante «Acciones» muestra el identificador y el título de la lección, el curso y el módulo, y la posición sobre la duración del vídeo. Las tres acciones muestran la duración de Vídeo, el número de clips de Shorts y el número de preguntas de Test. «¿Ya sabes esto?» abre el test previo. Los datos que se muestran salen del catálogo Java. [Mockup seleccionado](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)

## Arranque y reapertura

Crea los servicios una sola vez. Lección e Inicio reciben la misma instancia de Cursos. La pantalla usa el `studentId` opaco de la sesión. [Configuración de AsyncStorage](../cursos/README.md)

Si montas `createLessonService(courses, { analytics })`, el servicio encola un `repaso` al abrir un tramo de repaso. También encola `leccion_saltada` al completar por primera vez una lección con `test_passed` y una entrada `before_video` antes del fin del vídeo. Pasa el destino completo de Test a la confirmación. [Montaje de la cola](../analitica/README.md)

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';
import { createHomeService } from './src/inicio/index.js';
import { createLessonService, secondsToMMSS } from './src/leccion/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));
export const home = createHomeService(courses);
export const lesson = createLessonService(courses);

export async function reopenAt42(studentId) {
  const courseId = 'java-desde-0';
  const target = await home.startCourse(studentId, courseId);
  if (!target) return null;

  const card = await lesson.loadLesson(studentId, target);
  // Con un alumno nuevo, envía el 0 en el evento de inicio real de reproducción.
  await lesson.savePosition(studentId, card.target);
  // Cuando el reproductor informe del segundo 42, guárdalo antes de volver.
  await lesson.savePosition(studentId, { ...card.target, mode: 'video', positionSeconds: 42 });

  const resume = await home.continueCourse(studentId, courseId);
  const resumed = await lesson.loadLesson(studentId, resume);
  return `${secondsToMMSS(resumed.positionSeconds)} de ${secondsToMMSS(resumed.video.durationSeconds)}`;
}
```

Con un alumno de prueba nuevo, devuelve `00:42 de 13:09`. La primera ficha contiene `course.id: 'java-desde-0'`, `module.id: '1'`, `lesson.id: '1.1'`, el título «Presentación del curso» y `video: { youtubeId: 'NFDjCN4r_68', durationSeconds: 789 }`. Tiene un clip, cero preguntas y empieza en estado `pending`. La ficha es de solo lectura. «Mis cursos» mantiene «Sin empezar» hasta el primer guardado, incluso si el segundo guardado es `0`.

## Operaciones de pantalla

| Operación asíncrona | Resultado |
| --- | --- |
| `loadLesson(studentId, selection)` | Ficha con `course`, `module` y `lesson`, todos con `id` y `title`. Incluye `lesson.status`, `video`, `positionSeconds`, el `target` resuelto y `sections` en orden editorial. Cada apartado da `id`, `title` y `positionSeconds` de su primer tramo. `shorts` y `test` contienen `{ available, count }`. |
| `savePosition(studentId, target)` | Resumen actualizado de Cursos. Envía los IDs y el punto real de reproducción. Se guardan el segundo de vídeo y el clip de Shorts por separado. |
| `videoFromShort(studentId, ids, shortId, { fullSegment: true })` | Destino de vídeo en el inicio del tramo completo. Omite la opción para «Ver en el vídeo» desde el inicio exacto del clip. |
| `openTest(studentId, ids, entry)` | `{ available, count, target }`. `count` indica cuántas preguntas saldrán en el test: ocho en las lecciones con test. El destino contiene `{ courseId, lessonId, screen: 'test', entry }`. Usa `'before_video'` en «¿Ya sabes esto?» y `'after_video'` al final. |
| `reviewQuestion(studentId, ids, segmentId)` | Destino explícito de vídeo desde el inicio del tramo explicativo, con `segmentTitle`. |
| `finishVideo(studentId, ids)` | Guarda la duración exacta y devuelve `{ progress, test, canConfirm }`. `test` tiene el mismo formato que `openTest` y lleva la entrada `after_video` si hay preguntas. |
| `confirmAndContinue(studentId, ids, confirmation)` | Resumen actualizado de Cursos, `nextLessonId` y `nextTarget`. Con banco vacío, llama con `'video_finished'` tras el final guardado y el toque de confirmación. Con preguntas, llama con `'test_passed'` cuando Test comunique el aprobado. |

`ids` contiene `{ courseId, lessonId }`. Como `selection`, pasa el destino que devuelve Inicio o `courses.getResumeTarget`, o pasa los IDs del temario. Si solo envías los IDs, se recupera el vídeo de esa lección. Añade `mode: 'shorts'` para recuperar su clip. Los destinos explícitos de reproducción tienen uno de estos formatos:

```js
{ courseId: 'java-desde-0', lessonId: '1.1', mode: 'video', positionSeconds: 42 }
{ courseId: 'java-desde-0', lessonId: '1.1', mode: 'shorts', segmentId: '1.1.2-a-s' }
```

El punto explícito prevalece sobre el marcador, incluido el segundo cero. Sin marcador, el vídeo empieza en `0` y Shorts en el primer clip de la lección. Si se pide Shorts en una lección sin clips, la ficha ofrece el mismo vídeo con su marcador y `shorts: { available: false, count: 0 }`. En Shorts, `positionSeconds` de la ficha es el inicio del clip en la escala del vídeo original. Usa `findShort(target.segmentId)` del catálogo para consultar los límites del clip. El nombre `segmentId` en un destino de Shorts identifica históricamente al clip. El `segmentId` de una pregunta identifica el tramo explicativo.

Los tiempos están en segundos absolutos desde el inicio del vídeo. Se aceptan fracciones, retrocesos y el intervalo cerrado entre `0` y `video.durationSeconds`. Usa `secondsToMMSS` al mostrar tiempos. Para un salto de apartado, abre la lección con `mode: 'video'` y el `positionSeconds` del apartado. Presenta `pending`, `in_progress` y `completed` como «Pendiente», «En curso» y «Completada».

## Eventos del reproductor y navegación

1. Al entrar, consulta la ficha. Monta el reproductor al iniciar la reproducción. Pásale el `youtubeId` público y el segundo inicial. En Shorts, usa también el inicio y fin del clip del catálogo. Carga la transcripción con `loadTranscript(lessonId)` solo si se solicita.
2. Al empezar a reproducir, guarda el punto inicial con `savePosition`, incluido `0`. Durante la reproducción y al pausar, guarda el segundo real o el ID del clip activo. Emite los checkpoints en orden, incluyendo saltos hacia atrás. Descarta las notificaciones tardías del reproductor de una pantalla o modo que se está cerrando.
3. Antes de cambiar de modo, abrir Test durante una reproducción, volver o refrescar Inicio, guarda el último punto y espera al resultado. Para cambiar de modo, llama a `loadLesson` con los mismos IDs y el nuevo modo, omitiendo el punto inicial. Para «Ver en el vídeo», guarda el clip activo y pasa el destino de `videoFromShort` a `loadLesson`. En `1.1`, el clip `1.1.2-a-s` abre `02:08`. La opción de tramo completo abre `02:00`.
4. Al recibir el evento de fin del vídeo completo, espera a `finishVideo`. Abre `test.target` si existe. Con `canConfirm: true`, muestra «Confirmar y continuar». Si se reabre un vídeo en el último segundo guardado, vuelve a ofrecer la acción correspondiente. Al acabar un clip, el feed de Shorts decide si pasa al siguiente clip.
5. Tras la confirmación o el aprobado, espera a `confirmAndContinue`. Si hay `nextTarget`, pásalo a `loadLesson` para recuperar el vídeo de la siguiente pendiente. Puede estar en otro módulo o antes en el temario. Si `nextLessonId` y `nextTarget` son `null`, muestra «Curso terminado». La confirmación repetida cuenta una sola vez. Repasar una completada conserva su estado y la continuación pendiente de Inicio.

Cuando `openTest` devuelve `{ available: false, count: 0, target: null }`, muestra «Test no disponible» y desactiva «¿Ya sabes esto?». Con un banco disponible, Test gestiona preguntas, respuestas y puntuación. Al fallar, conserva la sesión del test y abre el destino que devuelve su operación `reviewQuestion`. Guarda el salto cuando empiece a reproducirse. La navegación de repaso deja la lección pendiente de confirmación. [Contrato de Test](../test/README.md)

```js
export async function reviewAfterError(studentId, session, questionId) {
  const destination = await lessonTest.reviewQuestion(studentId, session, questionId);
  return lesson.loadLesson(studentId, destination);
}
```

Al volver del vídeo, pasa la misma `session` a `lessonTest.getAttempt`. El tramo puede existir aunque el catálogo carezca de un clip asociado.

## Errores y reintento

Usa `error.code` para decidir qué hacer y muestra `error.message` en español. Lección propaga los errores de Cursos. [Códigos y mensajes de Cursos](../cursos/README.md#errores)

| Código | Caso o acción de pantalla |
| --- | --- |
| `NOT_ENROLLED` | Falta inscripción. Vuelve a Inicio para que el alumno elija «Empezar». |
| `COURSE_NOT_FOUND`, `LESSON_NOT_FOUND`, `INVALID_STUDENT` | Ruta o sesión inválida. |
| `INVALID_MODE`, `INVALID_POSITION`, `INVALID_SEGMENT` | Modo desconocido, segundo fuera de rango o no finito, o clip ausente o ajeno. |
| `REVIEW_SEGMENT_NOT_FOUND` | El tramo explicativo es inexistente o pertenece a otra lección. «El tramo de repaso no está disponible en esta lección.» |
| `INVALID_TEST_ENTRY` | Contexto de entrada a Test desconocido. |
| `INVALID_CONFIRMATION` | La confirmación recibida carece del requisito correspondiente. |
| `STORAGE_ERROR` | Conserva la última ficha válida y el punto pendiente de guardar. Ofrece «Reintentar» con la operación y el punto que fallaron. Espera al resultado antes de navegar. |

## Datos, privacidad y coste

La ficha, el marcador y los saltos se resuelven en el dispositivo con el catálogo empaquetado y AsyncStorage. YouTube recibe el ID público del vídeo y los tiempos pertinentes. El `studentId`, el nombre, el correo, el historial y las respuestas del alumno quedan en la app y fuera de las peticiones de reproducción y de IA. Este flujo también se aplica a menores.

La plataforma de 480 carece de API pública. Para incorporar un catálogo futuro, conecta la nueva fuente detrás de los exports y helpers de `src/data/catalog.js`. Conserva los IDs de curso, módulo, lección, tramo y clip que usan el progreso y Test. Para compartir progreso entre dispositivos, inyecta en Cursos un adaptador con `read(studentId, courseId)` y `update(studentId, courseId, change)` atómico sobre el registro más reciente. `read` devuelve `null` cuando carece de inscripción. Las pantallas conservan las mismas llamadas. [API del catálogo](../data/README.md) · [Adaptador de Cursos](../cursos/README.md#almacenamiento-y-coste)

Claude Opus 5.5 en T3 Code interpretó los subtítulos automáticos en español de los 15 vídeos y propuso 51 clips y 185 tramos. La revisión humana validó el catálogo. El 30 % de vídeos con transcripción corresponde al catálogo del cliente. El coste de inferencia de Lección es **0 € por alumno y mes**. La preparación se ejecuta una vez por vídeo. La SPEC estima en producción unos **180 €/mes** de servidor para 1.200 alumnos, equivalentes a **0,15 €/alumno/mes**, con 20 mensajes y 4 tests mensuales por alumno. [Ficha del segmentador](../../agents/segmentador.md) · [Hipótesis de producción](../../SPEC.md#9-coste)

## Verificación y demo de equipo de cinco minutos

Ejecuta desde la raíz con Node 22.15 o superior. El cargador adapta el import del JSON de Metro y bloquea la carga de transcripciones en estas pruebas.

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/cursos/cursos.test.mjs tests/inicio/inicio.test.mjs tests/leccion/leccion.test.mjs
```

1. **0:00–2:00 · Reanudar.** En Expo Go, inicia Java en «Explorar cursos» con un alumno nuevo. Deja que la primera lección llegue a `00:42`, vuelve a Inicio tras el guardado y toca «Continuar» con una mano. Debe reabrirse `1.1`, «Presentación del curso», en `00:42` de `13:09`. Repite el acceso desde «Mis cursos».
2. **2:00–3:00 · Alternar modos.** Abre Shorts y muestra cómo «Ver en el vídeo» salta a `02:08` desde el clip de `1.1`. El tramo completo comienza en `02:00`.
3. **3:00–5:00 · Fallar y repasar.** En la `1.2`, abre «¿Ya sabes esto?», falla una pregunta y pulsa «Ver MM:SS». Comprueba el tramo, vuelve al mismo intento y termina el test. Si apruebas, abre la siguiente lección. Por ejemplo, la pregunta `1.2-q4` abre el tramo `1.2.1-c` en `02:46`, aunque ese tramo no tenga un short asociado.

La prueba con teléfono queda a cargo de la integración de interfaz. Registrad modelo de teléfono, sistema, versión de Expo Go y condiciones de 4G. Medid desde el toque en «Continuar» hasta la ficha usable y desde el toque en el control de reproducción hasta que empiece el vídeo en el marcador. Repetid con la app ya cargada en modo avión para comprobar que la ficha y el salto se resuelven localmente.
