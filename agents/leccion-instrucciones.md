# Agente de Lección · 480 Academy

Implementa en la rama `Lección` el servicio que permite abrir una lección concreta, reproducirla desde el punto correcto, cambiar a sus shorts, entrar en su test y continuar tras completarla. Entrega JavaScript con JSDoc compatible con React Native y Expo Go, pruebas ejecutables en Node y un contrato para el agente de interfaz. Ese agente conectará el reproductor, los eventos de reproducción, las pantallas y la navegación.

## Prepara la rama y reutiliza la base

1. Ejecuta `git fetch origin`, `git worktree list` y `git status -sb`. Trabaja en el directorio de la rama existente `Lección` (con tilde). Si solo existe en el remoto, usa `git switch --track origin/Lección`. Comprueba `git branch --show-current` antes de editar y de hacer commits. Conserva el trabajo que ya haya en la rama.
2. En la revisión del 28/11/2026, `origin/Lección` estaba en `e0317a5`. `origin/Inicio` (`5e6bc9c`) ya incluía `origin/main` (`58ead12`), `origin/Cursos` (`a1a5858`) y la corrección de Cursos para los shorts del catálogo v2. Revisa el grafo actualizado con `git log --oneline --graph --decorate --all`. Si sigue esa distribución, integra `origin/Inicio` **desde Lección** mediante `git merge origin/Inicio`. Si todo ha llegado a `origin/main`, integra esa base. Haz todas las integraciones y cambios propios en `Lección`.
3. Lee `SPEC.md` (§§2–6 y 11), `CONTRIBUTING.md`, `docs/decisiones.md` y `BITACORA.md`. Tras integrar, consulta `src/data/README.md`, `src/data/catalog.js`, los contratos y las implementaciones de `src/cursos/` y `src/inicio/`, y sus pruebas. Ejecuta las suites de Cursos e Inicio antes de implementar.

## Traduce la variante «Acciones» al contrato

La variante seleccionada es **Agrupado → 480 original → Lección 3 «Acciones»**. Inicio abre el vídeo con «Continuar». Desde «Mis cursos» se entra por el temario o se continúa en vídeo o shorts. Lección muestra posición y duración, identificador y título de la lección, curso y módulo. Sus tres acciones son **Vídeo** (duración), **Shorts** (número de clips) y **Test** (número de preguntas). «¿Ya sabes esto?» permite hacer el test antes de ver el vídeo. Si se acierta todo, se puede avanzar. El mismo test está disponible al acabar el vídeo. Usa títulos, tiempos y cantidades del catálogo de Java. [Mockup seleccionado](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)

Expón una factoría, por ejemplo `createLessonService(courses)`, en `src/leccion/index.js`. Inyecta la misma instancia de Cursos que recibe Inicio. Documenta estos casos desde un único punto de importación. Cuando Cursos ya ofrece la operación exacta, la interfaz puede llamarla directamente.

| Acción | Datos y comportamiento |
| --- | --- |
| Cargar Lección | Acepta un destino de Inicio/Cursos o un `courseId` y `lessonId` elegidos en el temario. Comprueba inscripción y pertenencia. Devuelve curso, módulo y lección con sus títulos e IDs, estado de la lección, `youtubeId`, duración, posición inicial, apartados en orden y disponibilidad y recuentos de Shorts y Test. Obtén el índice de `lesson.sections`, con ID, título y segundo del primer tramo para saltar al tema. La consulta es de solo lectura. |
| Abrir vídeo o shorts | Conserva el destino explícito si es válido, incluido el segundo cero. Si solo llega la lección, recupera **su propio marcador** del modo pedido. El valor inicial es cero para vídeo o el primer clip disponible para shorts. Si carece de clips, devuelve la alternativa de vídeo de esa lección. |
| Empezar, pausar, cambiar de modo o salir | Al iniciar la reproducción guarda el primer punto, aunque sea cero. Acepta actualizaciones durante la reproducción y el último punto al salir. Usa `courses.saveLessonPosition` y espera al guardado antes de cambiar de pantalla o refrescar Inicio. Conserva por separado segundos y clip. Acepta retrocesos intencionados y segundos fraccionarios. |
| «Ver en el vídeo» desde Shorts | Recibe el ID del clip, resuelve `findShort` y abre el vídeo de la misma lección en `short.start`. Si la acción pide el **tramo completo** que lo explica, usa `getShortSegment(short).start`. Son destinos que pueden diferir. |
| Test previo o al final | Devuelve un destino con los IDs de curso y lección y el contexto de entrada. Test se encarga de preguntas, respuestas y puntuación. Con cero preguntas, devuelve la acción indisponible y su recuento real. Con preguntas, el test previo se puede abrir antes del primer marcador. Abrirlo conserva el progreso. |
| «Ver MM:SS» tras un fallo | Test entrega la referencia del tramo de la pregunta. Resuelve `getQuestionTarget(question)` o `findSegment(segmentId)`, comprueba que pertenece a la lección y devuelve el vídeo en `segment.start`, con el título del tramo. El salto explícito prevalece sobre el marcador guardado. Un fallo permite repasar y deja la lección pendiente de confirmación. |
| Confirmar y continuar | Llegar al último segundo guarda la posición y ofrece el test disponible. Solo una confirmación explícita de finalización, o el aprobado comunicado por Test, llama a `courses.completeLesson`. Con el banco vacío permite confirmar al terminar el vídeo. Usa el `nextLessonId` devuelto para avanzar, también entre módulos o a una pendiente anterior. Si es `null`, devuelve el estado de curso terminado. Repasar una completada conserva tanto el recuento como el destino pendiente de Inicio. |

### Dos detalles del código que afectan al diseño

- **Continuar el curso y abrir una lección concreta son operaciones distintas.** `courses.getResumeTarget(studentId, courseId, mode)` elige la pendiente del curso. Al abrir otra desde el temario, al repasar una completada o al alternar modos, esa llamada puede devolver otra lección o `null`. Si la API sigue sin ofrecer lectura por lección, añade en `src/cursos/index.js`, dentro de esta rama, una operación de solo lectura como `getLessonTarget(studentId, courseId, lessonId, mode)`. Reutiliza allí la validación, `readProgress` y `resumeTarget` existentes. Conserva las firmas públicas, la recuperación de marcadores v1 y el almacenamiento actual. En Lección consume únicamente la API pública.
- **Un clip y un tramo tienen IDs distintos.** El checkpoint de Cursos conserva el nombre histórico `{ mode: 'shorts', segmentId: short.id }`. El campo `question.segmentId` identifica en cambio un tramo explicativo, incluso uno sin short. Por ejemplo, el único clip de `1.1`, `1.1.2-a-s`, empieza en el segundo **128**. Su tramo `1.1.2-a` empieza en el **120**. Usa estos dos valores para probar ambos saltos.

Usa los helpers públicos del catálogo para obtener datos y `secondsToMMSS` para los ejemplos de presentación. Valida el destino antes de cualquier escritura. Propaga los códigos y mensajes en español de `CoursesError`, incluidos `NOT_ENROLLED`, `INVALID_POSITION` y `STORAGE_ERROR`. Documenta el error para un tramo ajeno o inexistente. Reservar la inscripción a Inicio evita que una ruta obsoleta cree progreso. Permite reintentar un fallo de almacenamiento con el último estado válido.

Resuelve la consulta, los destinos y los guardados en el dispositivo con el catálogo empaquetado y el adaptador de Cursos. Solo el reproductor necesita red para cargar YouTube. Basta el `studentId` opaco para el progreso local. La URL del vídeo solo necesita el identificador público y, en su caso, el tiempo. Mantén las transcripciones bajo carga perezosa y conserva los ficheros generados en `src/data/`. La preparación del contenido ya está documentada en `agents/segmentador.md`. El coste de inferencia de abrir o reanudar una lección es cero.

## Pruebas de aceptación y entrega

Prueba desde la API pública con el catálogo y los servicios reales. Reutiliza `tests/cursos/catalog-loader.mjs` y `tests/cursos/file-storage.mjs`. Usa datos de prueba aislados para ejercitar un test disponible y un fallo de pregunta mientras las 15 lecciones mantengan `questions: []`.

1. **Inicio → vídeo → reapertura.** Empieza `java-desde-0` desde Inicio. La ficha de `1.1` devuelve «Presentación del curso», vídeo `NFDjCN4r_68`, 789 segundos, un clip y cero preguntas. Cargar la ficha deja «Sin empezar». Reproduce, guarda 42 y reabre el almacenamiento con instancias nuevas. Inicio y Cursos vuelven a `1.1` en `00:42` de `13:09`. Otro alumno conserva su propio progreso.
2. **Temario y modos independientes.** Guarda puntos diferentes en dos lecciones. Abre expresamente la que no ofrece «Continuar» y alterna vídeo y shorts. Recupera su segundo y su clip. Comprueba el retorno al segundo 128 desde el clip y al 120 desde el tramo. Prueba también una lección sin clips y el repaso desde un curso terminado.
3. **Test y avance.** Con un banco de prueba, entra antes de reproducir. Un error abre el tramo correcto aunque exista un marcador distinto y permite volver a Test. Un aprobado previo permite avanzar sin ver el vídeo. Con el catálogo real, llegar a 789 no completa `1.1` por sí solo. Confirmar dos veces cuenta una sola vez. Comprueba `1.2 → 2.1` con `1.1` ya completada y `nextLessonId: null` al terminar la última pendiente.
4. **Errores y concurrencia.** Comprueba inscripción ausente, curso o lección desconocidos, clip o tramo de otra lección, modo inválido, segundos negativos, no finitos o superiores a la duración. Esas entradas dejan el registro intacto. Simula un fallo de almacenamiento y su reintento, además de un guardado concurrente con una confirmación.

Ejecuta desde la raíz con Node 22.15 o superior, después de crear la suite de Lección:

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/cursos/cursos.test.mjs tests/inicio/inicio.test.mjs tests/leccion/leccion.test.mjs
```

Entrega `src/leccion/README.md` con llamadas copiables, resultados, unidades, casos vacíos, errores y la secuencia de eventos que debe emitir la interfaz. Incluye un recorrido reproducible del segundo 42 y otro del salto desde Test. Registra en `BITACORA.md` las pruebas ejecutadas y deja identificada la comprobación posterior del reproductor y del guardado nativo en Expo Go. Prepara los cambios para revisión según `CONTRIBUTING.md`. La interfaz, el feed de Shorts y el motor de Test corresponden a sus respectivos agentes.
