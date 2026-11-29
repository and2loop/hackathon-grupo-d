# Agente de Cursos · 480 Academy

Implementa en la rama `Cursos` la lógica que permite a un alumno empezar el curso desde Inicio, encontrarlo en «Mis cursos», consultar su temario y continuar donde lo dejó en vídeo o en shorts. Entrega un módulo de JavaScript que otro agente pueda conectar a la interfaz. Las pantallas, el reproductor y la navegación visual corresponden a ese agente.

## Antes de escribir código

1. Actualiza las referencias con `git fetch origin`. Trabaja en la rama existente `Cursos`, respetando las modificaciones locales. Comprueba con `git branch --show-current` que estás en ella antes de editar o hacer commits. Puedes consultar otras ramas con `git show` y `git diff`.
2. En la revisión del 28/11/2026, `origin/Cursos` estaba en `4028db7` y el catálogo ya estaba integrado en `origin/main` en `be3f5c2` (PR #8). Comprueba el estado actual. Si sigue esa relación, incorpora el catálogo **desde Cursos** con `git merge --ff-only origin/main`. Si las ramas han divergido y falta el catálogo, integra el historial necesario en `Cursos` conservando el trabajo de ambos lados. Evita copiar los ficheros generados a mano.
3. Lee `SPEC.md` (§§2, 4–6 y 11), `CONTRIBUTING.md`, `docs/decisiones.md`, `BITACORA.md`, `src/data/README.md` y `src/data/catalog.js`. Revisa si desde entonces se ha integrado algún servicio de alumno, progreso o almacenamiento, así como los scripts de pruebas disponibles. Reutiliza sus contratos y convenciones.

## Flujo que debe poder representar la interfaz

El enunciado «Reto 480 Academy» pide una muestra de **10 a 15 vídeos de un único curso** (pág. 2). Los 15 vídeos de Java que ya contiene el repositorio cubren la muestra. Da el catálogo por cargado. La carga de contenido, el panel de administración y el procesamiento de vídeo quedan fuera del encargo.

La variante enlazada usa **Agrupado · 480 original · Cursos 2 «Cuadrícula»**. La tarjeta enseña el título y «Lección N de M» o «Sin empezar». Debajo aparece «Ver cursos terminados (N)». Inicio ofrece continuar la lección en un toque. Desde Cursos, el alumno puede abrir la siguiente lección en vídeo o en shorts. El test vive dentro de Lección. Los títulos de React, Git y Python, el nombre de la alumna y las cifras del diseño son ejemplos. [Mockup seleccionado](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)

| Acción del alumno | Resultado que entrega Cursos |
| --- | --- |
| Elige el curso en Inicio | Lo incorpora una sola vez a sus cursos. La inscripción por sí sola deja el curso «Sin empezar». |
| Consulta «Mis cursos» | Devuelve sus cursos sin empezar y en marcha, el número de terminados y el acceso a la lista de terminados. Admite listas vacías. Consultar la lista o el temario es una operación de lectura. |
| Abre el temario | Devuelve módulos y lecciones en el orden editorial, con sus identificadores, títulos, duración en segundos y estado de cada lección. |
| Pulsa continuar en Inicio o en Cursos | Ambos consumen la misma operación. Recupera la lección pendiente en la que estaba trabajando, o la primera pendiente si carece de posición válida. El destino incluye el segundo del vídeo o el identificador del short, según el modo solicitado. |
| Completa una lección o la supera mediante el test previo | Acepta la confirmación de la funcionalidad responsable. Actualiza el progreso una vez y ofrece la siguiente pendiente, también al cambiar de módulo. Al completar todas, mueve el curso a terminados. Se puede volver a consultar su temario. |

## Reutiliza el catálogo y aísla el progreso

- Importa `course` y los helpers desde `src/data/catalog.js`. Hoy existe un curso, `java-desde-0`, con 4 módulos y 15 lecciones. Obtén los totales de `course.modules` y respeta el orden de sus arrays. El número de la tarjeta es la posición de la lección en **todo el curso**. Por ejemplo, `2.1` es «Lección 3 de 15», aunque su identificador sea una cadena.
- Usa `findLesson` y `findModuleOfLesson` al resolver identificadores, `getNextLesson` al avanzar, y `getShorts` y `findSegment` para validar un short y su lección. Los shorts son intervalos del vídeo de YouTube. El listado y el temario pueden resolverse con el catálogo empaquetado, sin descargar vídeos ni cargar transcripciones. Conserva intactos los archivos generados en `src/data/`.
- Sigue el stack del equipo, JavaScript con JSDoc, campos en inglés y compatibilidad con React Native y Expo Go. El código revisado contiene el catálogo y carece de servidor, base de datos operativa y `package.json`. Si al empezar ya existe una capa de persistencia compartida, úsala. En su ausencia, para la demo implementa persistencia local duradera compatible con Expo detrás del módulo de Cursos. Entrega el adaptador real y una prueba de reapertura. Una implementación en memoria sirve para las pruebas unitarias.
- Guarda por `studentId` y `courseId` la inscripción, las lecciones completadas y la posición necesaria para reanudar. Conserva por separado el segundo de vídeo y el último short de una lección cuando el alumno alterna modos. Deriva los estados y recuentos de esos datos y del catálogo. Basta el identificador del alumno que entrega la sesión. Mantén su progreso en el almacenamiento de la app, sin enviarlo a YouTube ni a servicios de IA.
- La plataforma de 480 Academy carece de API pública. El prototipo debe funcionar de forma independiente. Encapsula la lectura y escritura del progreso para que una futura integración pueda sustituir el almacenamiento sin cambiar las llamadas de Inicio, Cursos y Lección. La persistencia local de la demo permite reanudar en el mismo dispositivo.
- El 71 % del tráfico de la academia es móvil. Para que «Continuar» funcione con un toque y una carga razonable en 4G, resuelve el destino con los datos empaquetados y la posición guardada. Devuelve a la cuadrícula únicamente los datos de sus tarjetas. Deja la carga del reproductor para cuando el alumno elija reproducir. Los identificadores técnicos pueden seguir en inglés. Todo mensaje que llegue al alumno, incluidos los de error y los estados vacíos, debe estar en español.

### Qué aporta la IA al recorrido

La idea del equipo es que el alumno retome un concepto concreto en formato corto o vuelva al tramo que explica un fallo. Cursos contribuye conservando el identificador estable del tramo al reanudar. El agente segmentador ya preparó esos tramos a partir de subtítulos automáticos de YouTube. Consulta `agents/segmentador.md` para explicar el modelo utilizado, el tratamiento de las transcripciones y la revisión humana. El 30 % de vídeos con transcripción que cita el cliente describe su catálogo de producción. En la muestra del equipo se aprovecharon subtítulos de los 15 vídeos.

Las consultas y los guardados de Cursos deben funcionar con cero llamadas a modelos. Al describir privacidad y coste para la demo, especifica que el segmentador recibe contenido docente y que ni el nombre, ni el correo, ni el historial de los alumnos se incluyen en ese proceso. Hay menores entre los usuarios. Para el cálculo por alumno y mes, la inferencia durante el uso de Cursos aporta **0 €** bajo esta implementación. El coste de preparar el catálogo se incurre una vez por vídeo y se contabiliza por separado. Remite a `SPEC.md` §9 para las hipótesis del conjunto de la solución, incluida la escala de 1.200 alumnos.

## Contrato para el agente de interfaz

Expón un único punto de importación para Cursos, siguiendo la estructura existente o, si aún no hay convención, en `src/cursos/index.js`. Los nombres siguientes son una propuesta. Si hay equivalentes compartidos, conserva sus nombres y documenta la correspondencia.

| Operación | Contrato mínimo |
| --- | --- |
| `enrollCourse(studentId, courseId)` | Crea o recupera la inscripción. Repetirla conserva todo el progreso. |
| `listMyCourses(studentId)` | Devuelve `active` (incluye los que están sin empezar) y `completed`. Cada resumen incluye `courseId`, título, estado, número de completadas, total y ordinal de la lección que se puede continuar. La longitud de `completed` alimenta el contador. |
| `getCourseOutline(studentId, courseId)` | Devuelve el temario agrupado y el progreso del alumno. El temario permite abrir también una lección ya completada para repasar. |
| `getResumeTarget(studentId, courseId, mode)` | Devuelve `courseId`, `lessonId`, modo y `positionSeconds` o `segmentId`. Sin marcador, empieza en el segundo 0 o en el primer short disponible. Si la lección carece de shorts, indica que el modo disponible es vídeo. Un curso terminado devuelve `null` como destino de continuación. |
| `saveLessonPosition(studentId, courseId, lessonId, checkpoint)` | Lección y Shorts la llaman al empezar o guardar reproducción. Valida el rango del vídeo y la pertenencia del tramo. Abrir o volver a ver contenido conserva el conjunto de lecciones completadas. |
| `completeLesson(studentId, courseId, lessonId)` | Lección o Test la llaman al confirmar la finalización según sus reglas. Un intento fallido conserva la lección pendiente. Cursos consume ese resultado. La generación de preguntas, la puntuación y el salto al tramo del fallo pertenecen a Test. |

Documenta qué operaciones son asíncronas, qué devuelven ante una inscripción ausente o un ID desconocido y cómo se comunica un fallo de almacenamiento. Una escritura inválida debe dejar el progreso anterior intacto. Conserva actualizaciones compatibles si llegan a la vez un guardado de posición y una finalización. Si cambia el catálogo, descarta los marcadores obsoletos al calcular el destino y conserva el progreso que siga siendo válido.

## Verificación y entrega

Prueba el contrato desde su punto de importación público. Usa el catálogo real en al menos un recorrido. Estos casos deben poder demostrarse antes de entregar la lógica al agente de interfaz.

1. Un alumno nuevo obtiene dos listas vacías. Inscribirlo dos veces en `java-desde-0` produce una tarjeta «Sin empezar». Al empezar `1.1`, la tarjeta indica «Lección 1 de 15».
2. Guarda el segundo 42 en `1.2` y un short válido de esa misma lección. Reabre el almacenamiento y comprueba ambos destinos desde Inicio y Cursos mediante la misma API. Un segundo alumno conserva su propio estado.
3. Con `1.1` completada, empezar el vídeo de `1.2` o guardar un short mantiene el recuento en una. Si Test confirma que el alumno ya domina `1.2`, puede continuar en `2.1`. Repetir la confirmación deja el recuento en dos. Un test fallido mantiene la lección pendiente y permite volver al tramo que explica el error.
4. Completar la última pendiente deja un curso terminado, cero activos y ningún destino de continuación. Reabrir una lección completada para repasar mantiene ese resultado.
5. Comprueba una lección desconocida, un short de otra lección, un marcador obsoleto y una escritura que falla. Verifica que los datos válidos se pueden volver a leer. Los campos `questions` están vacíos en el catálogo actual y eso debe permitir completar el recorrido de Cursos.
6. Con la persistencia local de la demo y la red desactivada, abre «Mis cursos», consulta el temario y resuelve el destino de reanudación. Comprueba que esas tres operaciones funcionan sin solicitar vídeo, transcripciones ni inferencia. La reproducción del vídeo de YouTube requiere conexión.

Entrega al agente de interfaz la ruta de importación, un ejemplo ejecutable de inscripción → lectura → guardado → reanudación, el contrato de estados y errores y el comando de pruebas con su resultado. Para la demo de cinco minutos del equipo, deja preparado un recorrido breve que se pueda repetir en un teléfono con un alumno de prueba: empezar Java, guardar un punto de la lección, salir y retomarla desde «Mis cursos». La comprobación visual y de uso con una mano corresponde a la integración con la interfaz.

Mantén estas instrucciones en Markdown en el repositorio. Registra en `BITACORA.md` la sesión, el reparto con el agente de interfaz, las decisiones, las pruebas y los problemas que surgieron y cómo se resolvieron. Anota la herramienta de ejecución y el modelo que realmente utilizaste, la tarea y el motivo de la elección. El equipo podrá usar esa información en su presentación de 2 o 3 diapositivas. El enunciado pide que el repositorio y la bitácora estén al día al comenzar la segunda sesión del 30/11.

Los commits de esta tarea pertenecen exclusivamente a `Cursos`. Según `CONTRIBUTING.md`, la integración en `main` pasa por PR y revisión de otra persona.
