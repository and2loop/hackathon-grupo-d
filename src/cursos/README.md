# Integración de Cursos · 480 Academy

Importa desde `src/cursos/index.js`. Crea el servicio una vez al inicializar la app y comparte esa instancia entre Inicio, Cursos, Lección y Test. Usa el `studentId` opaco de la sesión. El catálogo empaquetado ofrece `java-desde-0` con 4 módulos y 15 lecciones.

Desde el proyecto Expo, instala la dependencia con `npx expo install @react-native-async-storage/async-storage`. AsyncStorage es persistente y está incluido en Expo Go. [Documentación de Expo](https://docs.expo.dev/versions/latest/sdk/async-storage/)

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));

export async function example(studentId) {
  const courseId = 'java-desde-0';
  await courses.enrollCourse(studentId, courseId);
  const { active } = await courses.listMyCourses(studentId);
  const outline = await courses.getCourseOutline(studentId, courseId);
  const target = await courses.getResumeTarget(studentId, courseId, 'video');

  if (target) {
    await courses.saveLessonPosition(studentId, courseId, target.lessonId, {
      mode: 'video',
      positionSeconds: 42,
    });
  }

  const resume = await courses.getResumeTarget(studentId, courseId, 'video');
  return { active, outline, resume };
}
```

## Operaciones

Las operaciones del servicio son asíncronas. Espera a que termine un guardado antes de cerrar la pantalla o volver a pedir su destino.

| Llamada | Devuelve |
| --- | --- |
| `enrollCourse(studentId, courseId)` | El resumen de la inscripción. Repetir la llamada conserva el progreso. |
| `listMyCourses(studentId)` | `{ active, completed }`, dos listas de resúmenes. `completed.length` alimenta «Ver cursos terminados (N)». Para un alumno nuevo devuelve dos listas vacías. Texto sugerido para la cuadrícula vacía «Todavía no tienes cursos. Elige uno en Inicio». |
| `getCourseOutline(studentId, courseId)` | Resumen más `modules`, en orden editorial. Cada módulo tiene `moduleId`, `title` y `lessons`. Una lección tiene `lessonId`, `title`, `durationSeconds` y `status`. Las completadas se pueden abrir para repasar. Devuelve `null` antes de la inscripción. |
| `getResumeTarget(studentId, courseId, mode)` | `{ courseId, lessonId, mode: 'video', positionSeconds }` o `{ courseId, lessonId, mode: 'shorts', segmentId }`. Devuelve `null` antes de la inscripción o con el curso terminado. |
| `getLessonTarget(studentId, courseId, lessonId, playback)` | `{ target, status }` de la lección elegida, incluso si está completada. Acepta un modo `'video'` o `'shorts'` para recuperar su marcador, o un checkpoint explícito como el de guardado. Es de solo lectura y devuelve `NOT_ENROLLED` como error si falta la inscripción. |
| `saveLessonPosition(studentId, courseId, lessonId, checkpoint)` | El resumen actualizado. `checkpoint` es `{ mode: 'video', positionSeconds }` o `{ mode: 'shorts', segmentId }`. Un guardado en el segundo `0` cuenta como inicio. El intervalo de vídeo va de `0` a `durationSeconds`, ambos incluidos, y admite segundos fraccionarios. Para Shorts, el campo `segmentId` recibe el `short.id` de esa lección. |
| `completeLesson(studentId, courseId, lessonId)` | El resumen actualizado y `nextLessonId`. Busca la siguiente pendiente desde la lección confirmada y vuelve al principio del temario si quedan pendientes anteriores. Devuelve `nextLessonId: null` al terminar. Repetir la confirmación conserva el recuento. |

Cada resumen contiene `courseId`, `title`, `status`, `completedLessons`, `totalLessons`, `resumeLessonOrdinal` y `progressLabel`. El ordinal empieza en 1 en el conjunto del curso y es `null` al terminar. El estado del curso es `not_started`, `in_progress` o `completed`. La interfaz puede mostrar `progressLabel` directamente, por ejemplo «Sin empezar», «Lección 3 de 15» o «Terminado». El estado de cada lección es `pending`, `in_progress` o `completed` y se puede presentar como «Pendiente», «En curso» o «Completada».

Inicio y «Mis cursos» consultan el mismo `getResumeTarget`. La continuación del curso elige la última lección pendiente con un marcador válido o la primera pendiente en orden editorial. Dentro de esa lección elige el marcador del modo pedido, el segundo `0` o el primer short disponible. Si la lección carece de shorts, devuelve `mode: 'video'`. Lección puede resolver el vídeo y Shorts los intervalos con los helpers del [catálogo](../data/README.md) cuando el alumno pulse reproducir.

En el catálogo v2, `getResumeTarget` devuelve el identificador del clip en el campo `segmentId` del destino de Shorts. Usa `findShort(target.segmentId)` para abrirlo y `short.segmentId` para obtener el tramo de una pregunta. Los marcadores v1 que identificaban un tramo se resuelven al clip equivalente al consultar, sin escrituras. Si el tramo quedó fuera de la selección, Cursos aplica la recuperación habitual y conserva las finalizaciones y el marcador de vídeo válido.

Guarda el primer punto al empezar a reproducir y actualízalo durante la reproducción o al salir. Cada modo conserva su propio marcador. El repaso de una lección completada conserva su estado y la continuación de las lecciones pendientes. Lección coordina las acciones del reproductor, el salto al tramo de un fallo y la confirmación tras el vídeo o el aprobado de Test. [Contrato de Lección](../leccion/README.md)

### Errores

Las operaciones rechazan con `CoursesError`. Usa `error.code` para decidir la acción de la interfaz y `error.message` como mensaje en español.

| Código | Cuándo ocurre |
| --- | --- |
| `INVALID_STUDENT` | `studentId` ausente o vacío. |
| `COURSE_NOT_FOUND` | ID de curso ausente o desconocido. |
| `LESSON_NOT_FOUND` | ID de lección ausente o desconocido en ese curso. |
| `INVALID_MODE` | Modo de reanudación o de guardado desconocido. |
| `INVALID_POSITION` | Segundo no finito, ausente o fuera de la duración. |
| `INVALID_SEGMENT` | ID que no corresponde a un short disponible de esa lección. |
| `NOT_ENROLLED` | Guardado o confirmación sin inscripción previa. |
| `STORAGE_ERROR` | Fallo de lectura o guardado, o registro local ilegible. La interfaz puede ofrecer reintentar. |

## Almacenamiento y coste

El adaptador guarda un registro por `studentId` y `courseId` en AsyncStorage. Serializa las escrituras de la misma inscripción en el mismo entorno de JavaScript con la misma instancia de AsyncStorage. Cada escritura actualiza el registro completo y las validaciones rechazan los datos inválidos antes de modificarlo. La lectura descarta los marcadores incompatibles con el catálogo actual y conserva las finalizaciones y los puntos válidos. Con una futura persistencia compartida basta implementar `read(studentId, courseId)` y `update(studentId, courseId, change)`. `update` aplica el cambio al registro más reciente de forma atómica. `read` devuelve `null` si la inscripción no existe.

La demo conserva el progreso en el almacenamiento de la app en el mismo dispositivo. Cursos resuelve la cuadrícula, el temario y la reanudación con el catálogo empaquetado y el registro local, sin enviar datos del alumno a YouTube ni a servicios de IA. Reproducir vídeo de YouTube sí requiere red.

El segmentador preparó los tramos estables con Claude Opus 5.5 en T3 Code a partir de subtítulos automáticos de los 15 vídeos. Separó frases por pausas, corrigió errores claros con un glosario y Andrés revisó el temario y los tramos. El segmentador recibe contenido docente. El nombre, el correo y el historial del alumno quedan fuera de ese proceso, también para los menores. El 30 % de vídeos con transcripción describe el catálogo de producción del cliente. La muestra dispone de los subtítulos de los 15 vídeos. El coste de inferencia de Cursos es **0 € por alumno y mes**. La preparación del catálogo se contabiliza por separado y ocurre una vez por vídeo. [Ficha del segmentador](../../agents/segmentador.md) · [Hipótesis de costes para 1.200 alumnos](../../SPEC.md#9-coste)

## Pruebas y demo

Comandos desde la raíz con Node 22.15 o superior. El cargador de pruebas permite a Node importar el catálogo generado para Metro y bloquea las importaciones de transcripciones. [Documentación de Node](https://nodejs.org/docs/latest-v22.x/api/module.html#moduleregisterhooksoptions)

```sh
node --import ./tests/cursos/catalog-loader.mjs tests/cursos/cursos.test.mjs
node --import ./tests/cursos/catalog-loader.mjs tests/cursos/demo.mjs
```

Las nueve pruebas pasaron con Node 22.23.1, también con la red desactivada mediante `unshare --user --map-root-user --net`. La prueba de reapertura usa el adaptador de Cursos con un backend de archivos para Node e instancias nuevas. El ejemplo imprime «Sin empezar» y, tras reabrir, «Lección 1.1 · segundo 42».

En el teléfono, una vez conectada la interfaz a Expo Go:

1. Entra con un alumno de prueba nuevo, elige Java en Inicio y comprueba «Sin empezar» en «Mis cursos».
2. Abre la primera lección, deja que el reproductor llegue al segundo 42 y sal cuando el punto se haya guardado. Cierra y vuelve a abrir la app con el mismo alumno.
3. En «Mis cursos», abre Java y continúa el vídeo. Debe recuperar la primera lección cerca de `00:42`. Repite desde «Continuar» en Inicio. Si guardas después un short de esa lección, al alternar deben recuperarse los dos puntos por separado.
4. Con la app y el catálogo cargados, activa el modo avión. Abre «Mis cursos», consulta el temario y comprueba qué lección ofrece «Continuar». La reproducción se comprueba de nuevo al recuperar la conexión.

La integración con la interfaz incluye la verificación del guardado nativo tras cerrar Expo Go, la comprobación visual y el uso con una mano.
