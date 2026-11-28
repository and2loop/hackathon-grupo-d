# Integración de Inicio · 480 Academy

Importa `createHomeService` desde `src/inicio/index.js`. Inyecta la instancia que comparten Inicio, «Mis cursos» y Lección. La pantalla obtiene el `studentId` opaco de la sesión y usa el nombre de sesión para su saludo. [Configuración de Cursos y AsyncStorage](../cursos/README.md)

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';
import { createHomeService } from './src/inicio/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));
export const home = createHomeService(courses);
```

## Contrato de pantalla

| Operación asíncrona | Resultado |
| --- | --- |
| `home.getHome(studentId)` | `{ continuation, discovery }`. Consulta el progreso sin escribir. Llama al cargar y al volver de Lección tras el guardado. |
| `home.startCourse(studentId, courseId)` | Inscribe y consulta el destino de vídeo. Se puede repetir tras un doble toque o un error de lectura. |
| `home.continueCourse(studentId, courseId)` | Consulta el destino de vídeo vigente sin escribir. Equivale a `courses.getResumeTarget(studentId, courseId, 'video')`. Llámala al tocar la tarjeta y abre Lección con el destino recibido. |

El destino que devuelven `startCourse` y `continueCourse` tiene `courseId`, `lessonId`, `mode: 'video'` y `positionSeconds`. Devuelven `null` si el curso está terminado. `continueCourse` también devuelve `null` si el alumno todavía carece de inscripción. Si se completa el curso con Inicio abierto, el toque puede devolver `null`. En ese caso, refresca Inicio.

`continuation` vale `null` para un alumno nuevo o con el curso terminado. Si existe, contiene `status`, `courseId`, `courseTitle`, `lessonId`, `lessonTitle`, `positionSeconds`, `durationSeconds` y `remainingSeconds`. Presenta «Empezar» y «Sin empezar» con `not_started`, y «Continuar» con `in_progress`. Usa `lessonId` para el identificador editorial y `secondsToMMSS` de `src/data/catalog.js` para mostrar los tiempos. Lección guarda el primer marcador y confirma la finalización por separado.

`discovery` siempre incluye estas cuatro listas, en orden editorial. Cada tarjeta contiene `courseId`, `title`, `channel`, `totalLessons` y `description`, que puede valer `null`. Una tarjeta se muestra en cada categoría para la que está marcada. Las inscripciones, incluidas las terminadas, quedan fuera de las cuatro listas. Java aparece inicialmente en «Explorar cursos» con las banderas actuales.

| Campo | Sección | Criterio editorial |
| --- | --- | --- |
| `newCourses` | Novedades | `isNew` |
| `trending` | Tendencias | `trending` |
| `promoted` | Promocionados | `promoted` |
| `explore` | Explorar cursos | Sin ninguna de las tres banderas |

Oculta las listas vacías. Si el alumno terminó el único curso, se puede mostrar «Has terminado los cursos disponibles. Puedes repasar el temario en Mis cursos». El acceso «Cursos» lleva a «Mis cursos» y su sección de terminados conserva el temario. El catálogo de la muestra carece de datos editoriales sobre nivel o test inicial. [Variante de Inicio «Vídeo grande»](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)

Usa `CoursesError.code` para decidir el tratamiento y muestra `CoursesError.message` en español. Por ejemplo, para `STORAGE_ERROR` conserva la última vista cargada, muestra «No se ha podido acceder al progreso guardado. Inténtalo de nuevo.» y ofrece «Reintentar» con la misma operación.

## Respuestas del recorrido de Java

Primera consulta con un alumno nuevo:

```js
{
  continuation: null,
  discovery: {
    newCourses: [], trending: [], promoted: [],
    explore: [{
      courseId: 'java-desde-0',
      title: 'MEGA Curso JAVA desde 0 [DAM - DAW]',
      channel: 'Aula en la nube',
      description: null,
      totalLessons: 15,
    }],
  },
}
```

`startCourse` devuelve la lección `1.1` en el segundo `0`. Al guardar el segundo `42` con `courses.saveLessonPosition(studentId, 'java-desde-0', '1.1', { mode: 'video', positionSeconds: 42 })` desde Lección y volver, `getHome` devuelve:

```js
{
  continuation: {
    status: 'in_progress',
    courseId: 'java-desde-0',
    courseTitle: 'MEGA Curso JAVA desde 0 [DAM - DAW]',
    lessonId: '1.1',
    lessonTitle: 'Presentación del curso',
    positionSeconds: 42,
    durationSeconds: 789,
    remainingSeconds: 747,
  },
  discovery: { newCourses: [], trending: [], promoted: [], explore: [] },
}
```

Al tocar «Continuar», el destino es `{ courseId: 'java-desde-0', lessonId: '1.1', mode: 'video', positionSeconds: 42 }`. Una vez confirmadas las 15 lecciones, `getHome` devuelve `continuation: null` con las cuatro listas vacías y `continueCourse` devuelve `null`.

## Verificación y demo en Expo Go

Ejecuta las pruebas y el ejemplo de carga, inscripción, guardado, cierre y reapertura del almacenamiento desde la raíz con Node 22.15 o superior:

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/cursos/cursos.test.mjs tests/inicio/inicio.test.mjs
node --import ./tests/cursos/catalog-loader.mjs tests/inicio/demo.mjs
```

El cargador adapta a Node el import del JSON para Metro y bloquea la carga de transcripciones. Con Node 22.23.1 y la red aislada mediante `unshare --user --map-root-user --net`, pasaron 9 pruebas de Cursos y 8 de Inicio. El ejemplo reabrió Java en `1.1`, segundo `42`.

1. Con la interfaz conectada en Expo Go, entra con un alumno de prueba y abre Java desde «Explorar cursos» con «Empezar».
2. Deja que el vídeo de «Presentación del curso» llegue a `00:42`. Guarda ese segundo desde Lección y espera a que termine el guardado antes de volver a Inicio.
3. Comprueba que Inicio muestra `00:42` de `13:09`, con `12:27` restantes. Pulsa «Continuar» con una mano. El reproductor debe abrir la lección `1.1` en el segundo `42`. Repite con 4G para comprobar la carga.
4. Para comprobar el recorrido sin conexión, activa el modo avión con la app ya cargada y consulta Inicio. Prueba el destino de «Continuar» y recupera la conexión para reproducir YouTube.

## Datos y costes

Inicio lee las tarjetas del catálogo empaquetado y consulta el progreso por `studentId` en AsyncStorage. Lección carga el reproductor al abrir el destino. Consultar Inicio y resolver «Continuar» funciona sin red y sin transmitir nombre, correo, identificador ni historial. El segmentador usó Claude Opus 5.5 en T3 Code con subtítulos automáticos en español y metadatos docentes. Tras la revisión del equipo, los 15 vídeos tienen 51 shorts y 185 tramos con identificadores estables. Inicio reutiliza esos identificadores al recuperar la lección guardada desde Shorts. El 30 % de cobertura del enunciado corresponde al catálogo del cliente. Los 15 vídeos de la muestra tenían subtítulos. [Ficha del segmentador](../../agents/segmentador.md)

La plataforma carece de API pública. Un catálogo futuro se conectaría en la lectura de catálogo de Inicio y Cursos, conservando los campos editoriales e identificadores de curso y lección. Para compartir progreso entre dispositivos, sustituye el adaptador de almacenamiento que recibe Cursos por uno que implemente `read` y `update` atómico. La pantalla puede seguir usando la misma factoría y las mismas operaciones. [Contrato de almacenamiento de Cursos](../cursos/README.md#almacenamiento-y-coste)

El coste adicional de inferencia de Inicio es **0 € por alumno y mes** mientras cada apertura y reanudación se resuelva en el dispositivo. La preparación de la muestra registró 17,8 millones de tokens, principalmente lecturas de caché, en un proceso único para los 15 vídeos. La estimación de producción de la SPEC contempla 1.200 alumnos, 400 vídeos de 15 minutos, un 30 % con transcripción, 20 mensajes y 4 tests mensuales por alumno, y una GPU propia de 24 GB. Estima menos de 5 € de preparación y unos 180 € al mes de servidor, equivalentes a 0,15 € por alumno y mes. [Medición de la muestra](../../agents/segmentador.md#tokens-gastados) · [Hipótesis y costes de producción](../../SPEC.md#9-coste)
