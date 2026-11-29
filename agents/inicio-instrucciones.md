# Agente de Inicio · 480 Academy

Implementa en la rama `Inicio` la lógica que permite a un alumno descubrir el curso de Java, empezarlo y, al volver, retomar la lección en un toque. Entrega un módulo JavaScript con JSDoc, compatible con React Native y Expo Go, que se pueda probar desde Node. Otro agente hará la pantalla, el reproductor, el saludo y la navegación visual.

## Prepara la rama

1. Ejecuta `git fetch origin`, revisa `git status` y trabaja en la rama existente `Inicio`. Si ya está abierta en otro directorio de trabajo, usa ese directorio. Verifica `git branch --show-current` antes de editar o confirmar cambios. Todos tus commits, incluidas las integraciones, pertenecen a `Inicio`.
2. Lee `SPEC.md` (§§2, 4–6 y 11), `CONTRIBUTING.md`, `docs/decisiones.md` y `BITACORA.md`. La revisión del 28/11/2026 encontró la especificación en `origin/Inicio` (`4028db7`), el catálogo v2 en `origin/main` (`58ead12`) y el servicio de progreso en `origin/Cursos` (`a1a5858`). Revisa el grafo actual con `git log --oneline --graph --decorate --all`. Desde `Inicio`, integra `origin/main` y, si aún falta el servicio, integra `origin/Cursos` en esa misma rama. Conserva las entradas de bitácora de ambos y el catálogo más reciente. Si el servicio ya llegó a `main`, usa esa versión.
3. Revisa `src/data/README.md`, `src/data/catalog.js`, `src/cursos/README.md`, `src/cursos/index.js`, `src/cursos/storage.js` y las pruebas en `tests/cursos/`. Importa desde las APIs públicas. La app comparte una instancia de `createCoursesService(createAsyncStorageProgressStore(AsyncStorage))` entre Inicio, Cursos y Lección. Recibe esa instancia como dependencia. Cursos ya mantiene la inscripción y los marcadores por alumno en el dispositivo.

## Del mockup a los datos

La variante elegida es **Agrupado → 480 original → Inicio 2 «Vídeo grande»**. Tras el saludo aparece «Continuar [curso]», con el tiempo visto y total, el identificador y título de la lección y cuánto queda. Debajo, «Novedades» permite descubrir otros cursos. «Continuar» abre directamente la lección en vídeo. «Cursos» lleva a «Mis cursos». Los nombres, cifras y cursos que aparecen en el diseño son ilustrativos. [Abrir la variante seleccionada](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)

| Situación | Comportamiento que debe poder ofrecer la interfaz |
| --- | --- |
| Alumno nuevo | Devuelve la continuación vacía y permite descubrir Java. Consultar o refrescar Inicio tiene que producir cero escrituras. El saludo usa el nombre de la sesión, si existe. La lógica de progreso solo recibe el `studentId` opaco. |
| Elige «Empezar» | Llama a `enrollCourse(studentId, courseId)` y después a `getResumeTarget(studentId, courseId, 'video')`. Devuelve el destino para abrir Lección. El curso aparece inmediatamente en «Mis cursos». Un doble toque o un reintento tras un fallo de lectura conserva una sola inscripción y el progreso anterior. |
| Inscrito, todavía sin empezar | Distingue `not_started` de `in_progress`. Ofrece «Empezar» y la primera lección en el segundo cero. Abrir Inicio, calcular el destino o pulsar el botón conserva «Sin empezar» hasta que Lección guarde el primer marcador. |
| Alumno con progreso | Ofrece «Continuar» y resuelve el destino con la misma llamada que Cursos. El segundo, la duración y el tiempo restante corresponden a la misma lección. Al volver desde Lección, vuelve a consultar el servicio para reflejar el último guardado o la siguiente pendiente. |
| Curso terminado | Retira la continuación y la acción de empezar ese curso. «Mis cursos» conserva el acceso al temario de terminados. Si el alumno termina el curso entre la carga de Inicio y el toque, acepta el destino `null` y permite refrescar. |

### Descubrimiento con el catálogo real

Usa `course` de `src/data/catalog.js`. El reto pide de 10 a 15 vídeos de un único curso y da el catálogo por cargado (pág. 2). Los 15 vídeos de `java-desde-0`, organizados en cuatro módulos, cubren la muestra. El título, el canal y el número de lecciones de una tarjeta salen del catálogo. Su descripción puede ser `null`. Muestra nivel o test inicial únicamente si existe un dato editorial que lo respalde.

Expón las agrupaciones previstas en la especificación. «Novedades» usa `isNew`, «Tendencias» usa `trending` y «Promocionados» usa `promoted`. En la muestra las tres banderas valen `false`. Para que el alumno nuevo pueda empezar, ofrece el curso sin etiqueta en «Explorar cursos» cuando queda fuera de esas tres listas. Las listas vacías se pueden ocultar. Conserva el orden editorial y excluye de descubrimiento los cursos ya inscritos. Con el catálogo actual es válido que, tras empezar Java, solo quede el bloque de continuación. Conserva intactos los JSON generados.

## Contrato para el agente de interfaz

Expón una factoría desde `src/inicio/index.js`, por ejemplo `createHomeService(courses)`, con estas operaciones asíncronas. Documenta los nombres finales, los campos anulables y ejemplos de respuesta en `src/inicio/README.md`.

| Operación | Entrada y resultado |
| --- | --- |
| `getHome(studentId)` | Lee `listMyCourses(studentId)`. Devuelve `{ continuation, discovery }`. La continuación puede ser `null`; si existe, incluye el estado de Cursos, título e ID del curso, título e ID de la lección, posición en segundos, duración y segundos restantes. `discovery` contiene listas de tarjetas ligeras para las tres categorías y el catálogo sin etiqueta. |
| `startCourse(studentId, courseId)` | Inscribe de forma idempotente y devuelve el destino de vídeo vigente o `null` si el curso ya terminó. |
| Continuar desde la tarjeta | Expón o reutiliza directamente `courses.getResumeTarget(studentId, courseId, 'video')`. Documenta la llamada que hará la pantalla al tocarla. El resultado es `{ courseId, lessonId, mode: 'video', positionSeconds }` o `null`. |

Para construir la tarjeta, resuelve `findLesson(target.lessonId)` y lee `lesson.title` y `lesson.video.duration`. Calcula `remainingSeconds = Math.max(0, durationSeconds - positionSeconds)`. El helper `secondsToMMSS` sirve para presentar los tiempos. El ordinal de Cursos y el ID editorial de lección son datos distintos. El tiempo al final del vídeo puede ser cero aunque Lección todavía no haya confirmado que se completó. Delega en Cursos la elección de la siguiente lección.

El 71 % del tráfico de la academia llega desde el móvil (pág. 1). Para que Inicio cargue en 4G y «Continuar» funcione con una mano, devuelve en la primera consulta solo los datos de las tarjetas y usa el catálogo empaquetado y el progreso local. El reproductor se carga al abrir Lección. La plataforma de 480 carece de API pública (pág. 2). Mantén el prototipo independiente y documenta dónde se conectaría un futuro servicio de catálogo o progreso manteniendo el contrato de la pantalla.

Toda la experiencia del alumno debe estar en español, incluidos los estados vacíos, los errores y el reintento. Los campos del contrato pueden seguir en inglés. Propaga los `CoursesError` con su `code` y su mensaje. Un `STORAGE_ERROR` debe permitir reintentar sin presentar al alumno como nuevo.

### Qué aporta la IA y qué datos usa

La idea del equipo permite volver al concepto que el alumno necesita repasar. El segmentador usó Claude Opus 5.5 en T3 Code para identificar momentos didácticos a partir de los subtítulos automáticos en español de los 15 vídeos. El equipo revisó los resultados y dejó 51 shorts y 185 tramos con identificadores estables. El 30 % de cobertura de transcripciones del enunciado describe el catálogo del cliente. La muestra de Java ya tenía subtítulos en sus 15 vídeos. Inicio aprovecha ese trabajo cuando un alumno vuelve desde Shorts y recupera la lección correcta. [Ficha del segmentador](segmentador.md)

Hay alumnos menores de edad. Usa el identificador opaco para consultar el progreso en el dispositivo. El nombre para el saludo procede de la sesión y se queda en la interfaz. La consulta de Inicio y la resolución de «Continuar» deben funcionar sin transmitir nombre, correo, identificador ni historial a servicios externos. Documenta este recorrido para que el equipo pueda explicar qué datos recibió la IA al preparar el catálogo y cuáles usa la app durante el aprendizaje.

El coste adicional de inferencia de Inicio es **0 € por alumno y mes**, bajo la hipótesis de que cada apertura y reanudación se resuelve localmente. Reutilizar los resultados del segmentador evita repetir ese gasto por alumno. Para el cálculo global del equipo, cita por separado el coste de preparación y la estimación de producción de `SPEC.md` §9, con sus hipótesis.

## Verificación y entrega

Hay una incompatibilidad reproducida que conviene comprobar al integrar. Las nueve pruebas de `Cursos@a1a5858` pasan con su catálogo original. Al ejecutarlas con `main@58ead12`, pasan cuatro y fallan cinco. Cursos valida el identificador del short con `findSegment`; en v2, `short.id` identifica el clip y `short.segmentId` identifica su tramo. Esto puede afectar incluso a Inicio cuando el último marcador del alumno procede de Shorts.

Si la incompatibilidad persiste, aplica en `Inicio` el ajuste mínimo en el servicio compartido. Usa `findShort` para validar el clip y su lección, y `short.segmentId` para resolver el tramo de una pregunta. Conserva el contrato público existente y admite los marcadores v1 cuando el tramo tenga un short equivalente en v2. Si ya no lo tiene, aplica el comportamiento de recuperación de Cursos sin perder segundos de vídeo ni lecciones completadas. Actualiza las pruebas que aún simulan la ausencia de shorts cambiando `isShort` para ejercitar una lección con `shorts: []`. Mantén estas reglas en Cursos para que Inicio y «Mis cursos» coincidan.

Prueba la API pública de Inicio contra el servicio real de Cursos. Reutiliza `tests/cursos/catalog-loader.mjs` y, para comprobar la reapertura, `tests/cursos/file-storage.mjs`.

1. Un alumno nuevo ve Java en «Explorar cursos», las categorías están vacías y dos lecturas seguidas no escriben nada. Comprueba también las tres banderas activas con datos de prueba.
2. Dos pulsaciones en «Empezar» dejan una inscripción y abren `1.1` en el segundo cero. Guarda el segundo 42 mediante Lección en esa misma lección y reabre el almacenamiento. Inicio y «Mis cursos» deben llevar a `1.1` en el segundo 42. El catálogo actual indica 789 segundos de duración y, por tanto, quedan 747. Un segundo alumno sigue viendo su propio estado.
3. Completa `1.1` y `1.2` mediante Cursos. Al refrescar, Inicio ofrece `2.1`. Completar la última pendiente quita «Continuar». Comprueba también un último marcador solo de shorts y un marcador antiguo del catálogo anterior.
4. Un alumno inválido, un curso desconocido y un fallo de almacenamiento producen errores distinguibles en español. Con la red desactivada, carga Inicio y resuelve «Continuar» hasta obtener la lección y el segundo guardado. Comprueba que ninguna operación solicita vídeo, transcripciones o inferencia. La reproducción de YouTube requiere conexión.

Ejecuta ambas suites y anota los resultados. Si nombras la prueba `tests/inicio/inicio.test.mjs`, la orden desde la raíz es:

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/cursos/cursos.test.mjs tests/inicio/inicio.test.mjs
```

Entrega al agente de interfaz la ruta de importación, un ejemplo ejecutable de carga → inscripción → guardado en Lección → reanudación y la respuesta esperada al completar el curso. Para la demo de cinco minutos del equipo, deja preparado este paso reproducible en un teléfono: abre Java, guarda el segundo 42, vuelve a Inicio y pulsa «Continuar». El vídeo debe abrirse en ese punto. Quien integre la pantalla comprobará el uso con una mano y la carga en 4G.

El equipo debe tener el repositorio y la bitácora al día al comenzar la sesión del 30/11 (pág. 3). Conserva estas instrucciones en Markdown y registra en `BITACORA.md` la sesión, el reparto con interfaz, las pruebas ejecutadas, los cambios de criterio y los problemas resueltos. Para las dos o tres diapositivas del equipo, deja constancia de la herramienta de ejecución y el modelo realmente utilizados, para qué tarea se eligieron y cómo encaja Inicio con Cursos y el catálogo. Sigue `CONTRIBUTING.md` para la revisión del PR desde `Inicio`.
