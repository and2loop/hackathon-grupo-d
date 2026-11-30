# Bitácora

## Sesión 1 · 23/11/2026

  - En esta primera sesión entre todos hemos planteado la solución al problema expuesto. Aportando ideas creativas, diseñando la arquitectura y empezando a desarrollar el paquete de diseño solicitado. Además, hemos recogido información que nos ha parecido esencial del cliente y hemos planteado propuestas para la UI. Individualmente:
      1. Andrés: Se ha encargado de la creación del repositorio, de darnos acceso a todo el equipo y, principalmente, del diseño de la arquitectura del programa.
      2. Sebastián: Ha reunido todas las dudas del equipo para las rondas de preguntas.
      3. Jose Manuel: Se ha encargado de analizar el enunciado y las restricciones del cliente, además de colaborar en la lluvia de ideas y del diseño inicial en papel.
      4. Pedro: Se ha encargado de empezar a desarrollar los documentos pedidos en el paquete de diseño.

### Problemas

  1. Duda con el procesamiento de vídeo: Inicialmente planteamos editar/fragmentar los vídeos con la IA en local, pero vimos que era inviable por hardware y costes.
   Resolución:
     Separamos las responsabilidades: Dejamos la IA local para tareas más sencillas y que no necesitan mucho procesamiento. Para ello utilizamos una IA frontera que se encarga de esta edición de vídeos.
  2. Encaje del tutor digital sin caer en el "típico chatbot": El cliente pidió ir más allá de un chat genérico y garantizar la privacidad de menores bajo el RGPD.
     Resolución:
       Acotamos el tutor únicamente al contexto del temario mediante IDs anónimos (sin datos personales) usando una IA en local para que no salgan datos de la empresa,, y priorizamos los tests dinámicos con salto directo al segundo exacto del fallo en el vídeo. 

## Catálogo · 28/11/2026

- Hemos generado el catálogo de los 15 vídeos del curso de Java: 4 módulos, 15 lecciones, 72 apartados, 185 tramos de 30–90 s (destino de las preguntas) y 51 shorts con los momentos importantes de cada lección, en `src/data/`.
- Lo ha hecho un agente (Claude Opus en T3 Code) a partir de los subtítulos de YouTube. Andrés ha validado el esquema, el temario y los tramos.
- Los shorts son marcas de tiempo sobre el vídeo de YouTube, así que no hay que cortar ni subir vídeo.
- Gasto: unos 17,8 M de tokens en total (≈ 1,2 M por vídeo, casi todo lectura de caché). Se hace una vez por vídeo, no por alumno.

### Problemas

  1. Los subtítulos automáticos venían sin puntuación y con errores ("dama y down" por "DAM y DAW").
     Resolución: frases cortadas por pausas y un glosario con las correcciones claras.

## Cursos · 28/11/2026

- Plan de trabajo de Astra con esfuerzo alto, conservado en [agents/cursos-instrucciones.md](agents/cursos-instrucciones.md). Implementación y pruebas con **GPT-6.2 Sol**, esfuerzo alto, en **Codex Desktop**. Se utilizó para conectar el catálogo Java con un contrato JavaScript, comprobar la persistencia y verificar los casos de concurrencia en el repositorio.
- Se actualizaron las referencias de `origin` y se incorporó el catálogo del PR #8 en `Cursos` por avance rápido hasta `be3f5c2`. `git fetch` necesitó autorización de escritura en `.git` y, tras concederla, terminó correctamente.
- Cursos entrega la inscripción, «Mis cursos», el temario, la reanudación de vídeo y shorts y el avance confirmado por Lección o Test. El agente de interfaz conecta ese contrato a Inicio y a la cuadrícula de Cursos, implementa la navegación y el reproductor, y comprueba el flujo con una mano en el teléfono. Quedan documentados la [API y el recorrido para Expo Go](src/cursos/README.md).
- Se eligió AsyncStorage porque aún no había almacenamiento compartido. Guarda por alumno y curso, con marcadores independientes por modo y escrituras serializadas por inscripción. El catálogo se consume empaquetado y las operaciones del alumno tienen un coste de inferencia de 0 € por alumno y mes. La preparación del catálogo se contabiliza una vez por vídeo. [Ficha del segmentador](agents/segmentador.md) · [Hipótesis de costes](SPEC.md#9-coste)
- Node exige indicar el tipo del JSON que Metro importa directamente. Se resolvió en el cargador de pruebas, con el catálogo generado intacto. Pasaron nueve pruebas en Node 22.23.1 con la red desactivada, incluidas la reapertura desde disco, la separación entre alumnos, los marcadores obsoletos y las escrituras concurrentes. El ejemplo reabrió Java en la lección 1.1, segundo 42. La verificación del almacenamiento nativo queda en el recorrido de integración en Expo Go.

## Inicio · 28/11/2026

- Preparación de la sesión del 30/11. El plan lo hizo Astra con esfuerzo alto y quedó en Markdown. La implementación y la verificación se hicieron con **GPT-6.2 Sol** en **Codex Desktop**, con esfuerzo alto, para conectar el catálogo y el progreso al contrato JavaScript de Inicio y reproducir el recorrido sin red. [Plan de Inicio](agents/inicio-instrucciones.md)
- Se integraron `origin/main` (`58ead12`) y `origin/Cursos` (`a1a5858`) en `Inicio`. El catálogo v2 queda intacto. Java aparece en «Explorar cursos» porque sus tres banderas editoriales están desactivadas. Inicio comparte la inscripción y el destino de «Continuar» con «Mis cursos». La interfaz conecta el saludo, la tarjeta, la navegación y el reproductor y verifica el recorrido con una mano y en 4G. [Contrato y pasos de demo en Expo Go](src/inicio/README.md)
- Tras integrar el catálogo v2 se reprodujeron cinco fallos de Cursos. La recuperación distingue el clip de su tramo y acepta los marcadores v1 cuando existe un clip equivalente. Si el tramo salió de la selección, se conserva el progreso de vídeo válido y las lecciones completadas.
- Pasaron 9 pruebas de Cursos y 8 de Inicio en Node 22.23.1 con `node --import ./tests/cursos/catalog-loader.mjs --test tests/cursos/cursos.test.mjs tests/inicio/inicio.test.mjs` bajo `unshare --user --map-root-user --net`. El ejemplo con almacenamiento en archivos reabrió Java en `1.1` a `00:42` de `13:09`, con `12:27` restantes, y retiró «Continuar» al finalizar. Queda la verificación del reproductor y del almacenamiento nativo tras integrar la interfaz.
- Para las diapositivas, el segmentador preparó 51 shorts y 185 tramos a partir del contenido docente. Inicio reutiliza el catálogo en el dispositivo y consulta Cursos por el identificador opaco del alumno. Cada reanudación se resuelve localmente, con un coste adicional de inferencia de **0 € por alumno y mes**. [Medición de la preparación](agents/segmentador.md#tokens-gastados) · [Estimación de producción](SPEC.md#9-coste)

## Lección · 28/11/2026

- Preparación de la sesión del **30/11 a las 10:00**. Se actualizaron las referencias de `origin` y se integró `origin/Inicio` (`5e6bc9c`) desde `Lección`. El plan de GPT-6.2 Astra con esfuerzo alto ya estaba guardado en la rama. [Plan de Lección](agents/leccion-instrucciones.md)
- Se comprobó la variante «Agrupado → 480 original → Lección 3 Acciones». Con el 71 % del tráfico móvil indicado en el reto, la ficha consulta el catálogo local y el progreso antes de montar el reproductor. Se aplicaron las condiciones del cliente sobre idioma, privacidad de menores, disponibilidad de transcripciones y ausencia de API pública. [Mockup seleccionado](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131) · [Contrato de interfaz](src/leccion/README.md)
- Cursos ofrecía continuar el curso y podía elegir otra lección. Se añadió una consulta de solo lectura por lección que conserva la recuperación de marcadores anteriores. Se verificó que el clip de `1.1` abre el vídeo en el segundo 128 y su tramo explicativo en el 120.
- Pasaron **27 pruebas en Node 22.23.1** con la red aislada mediante `unshare --user --map-root-user --net`. Incluyen el guardado en `00:42` de `13:09`, la reapertura desde disco, la tolerancia a fallos de almacenamiento y una confirmación concurrente con un guardado. El cargador impide importar transcripciones en estas pruebas.
- Lección entrega la ficha, los destinos, los checkpoints y el avance confirmado. Test gestiona el banco, las respuestas, el aprobado y el intento que se retoma tras repasar. Interfaz conecta la navegación y los eventos del reproductor. Shorts gestiona el feed. Quedan pendientes la comprobación en **Expo Go con teléfono y 4G** y la identificación de una pregunta real con su tramo para la demo. Las 15 lecciones tienen el banco vacío. La suite cubre el flujo con una pregunta aislada. [Guion de cinco minutos](src/leccion/README.md#verificación-y-demo-de-equipo-de-cinco-minutos)

### Material para las diapositivas

1. **Herramientas y modelos.** GPT-6.2 Astra con esfuerzo alto preparó el plan. Codex Desktop con GPT-6 implementó el contrato JavaScript y verificó el flujo compartido con Inicio y Cursos en el repositorio. Claude Opus 5.5 en T3 Code interpretó los subtítulos en contexto para localizar conceptos y momentos didácticos. El equipo validó el resultado. [Ficha del segmentador](agents/segmentador.md)
2. **Arquitectura y valor.** Inicio y Lección comparten Cursos y el registro local por alumno. El catálogo contiene 51 clips y 185 tramos de los 15 vídeos. Un fallo abre la explicación por ID de tramo. El aprobado confirma el dominio y el segundo de vídeo permite retomar la reproducción. El segmentador recibe contenido docente y el reproductor recibe el ID público y los tiempos. [Arquitectura y datos](src/leccion/README.md#datos-privacidad-y-coste)
3. **Coste.** Lección tiene un coste adicional de inferencia de **0 € por alumno y mes**. La preparación se reutiliza para todos los alumnos de cada vídeo. Unos **180 €/mes** de servidor para 1.200 alumnos (**0,15 €/alumno/mes**) es una hipótesis de producción de la SPEC con 20 mensajes y 4 tests mensuales por alumno. [Hipótesis de producción](SPEC.md#9-coste)

## Perfil · 28/11/2026

- GPT-6.2 Astra con esfuerzo alto preparó el plan. **Codex Desktop con GPT-6** implementó el servicio, escribió las pruebas y verificó el recorrido. Se actualizaron las referencias de `origin` y se incorporó `origin/Lección` (`cfd7734`) desde `Perfil`. Se comprobó en el navegador la selección «Agrupado → 480 original → Perfil 1 · Resumen». [Plan de Perfil](agents/perfil-instrucciones.md) · [Mockup seleccionado](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)
- Perfil comparte Cursos con Inicio y Lección. Contabiliza cada inscripción una vez y toma las lecciones completadas de la confirmación que guarda Cursos. El nombre opcional y la preferencia de avisos se almacenan por alumno en AsyncStorage. Las ediciones y el borrado se serializan por alumno. Privacidad muestra el alcance antes de confirmar y el resultado por alcance después. Se conservan las inscripciones, el progreso y los marcadores al borrar los ajustes locales. [Contrato para la interfaz](src/perfil/README.md)
- La demo usa Cursos y almacenamiento local. Identidad, Test y Repaso, emisor de certificados, historial y borrado de Tutor, y entrega de avisos quedan pendientes de integración. El banco de las 15 lecciones está vacío. Abrir Perfil consume **0 € de inferencia adicional por alumno y mes**. El segmentador recibió material docente. [Preparación del catálogo](agents/segmentador.md) · [Hipótesis de producción](SPEC.md#9-coste)
- Pasaron **39 pruebas en Node 22.23.1**, 12 de Perfil y 27 de Cursos, Inicio y Lección, también con la red aislada. Las pruebas cubren el marcador en `00:42`, la confirmación repetida, las 15 lecciones completadas, los ajustes concurrentes, la reapertura desde disco y el borrado parcial y reintento de Tutor con un proveedor de prueba. Queda conectar la pantalla y probar en Expo Go con teléfono y 4G el acceso con una mano, los textos en español y la confirmación con su alcance. [Guion de cinco minutos](src/perfil/README.md#verificación-y-demo-de-cinco-minutos)

## Documentación e integración · 29/11/2026

- Andrés, con Claude Opus 5.5 en T3 Code, subió el enunciado, el paquete de diseño y los mockups (`docs/enunciado`, `docs/mockups`) y fijó el layout `22331131`, que es el que ya implementa el código.
- Se alinearon SPEC, decisiones y CONTRIBUTING con lo construido. Fuera la base de datos, la IA local, WhisperX y el editor de vídeo. El tutor entra con Claude Haiku 5.5 a través de nuestra API, y la idea original queda como un único ciclo de aprendizaje.
- Se fusionaron en `main` las ramas de Sebastián (Inicio, Lección y Perfil). Pasan las 39 pruebas en `main`.
- Se añadieron `AGENTS.md`, para que cualquier agente o compañero trabaje igual, y `docs/recursos.md`, con el índice de funciones de cada módulo.
- Idea de Andrés: un panel para los tutores con dónde fallan más los alumnos y qué se saltan. Se rehicieron las historias de usuario para distinguir alumno y tutor (siguen siendo 8).
- **Corrección de Andrés:** el modelo del tutor digital y del resumen semanal no estaba decidido. Los documentos decían Claude Haiku 5.5, pero fue una propuesta del agente que nadie aprobó. Ahora pone **por definir**, y se explica que lo ideal es una IA local (privacidad de los menores y coste fijo), pero que para la demo no podemos montarla porque necesita un servidor con GPU. Claude Opus 5.5 sigue siendo el modelo de la preparación del catálogo, que ya está hecha.
- En la ronda de preguntas, 480 confirmó que no emite certificados. Perfil deja de mostrar ese acceso, aunque salga en el mockup.
- Los intentos de test usan un solo formato en la API y en la app, el que ya usa Perfil, así que no hace falta un traductor ([formato](docs/recursos.md#intentos-un-solo-formato)).

### Problemas

  1. Cada documento contaba una arquitectura distinta: base de datos e IA local en la SPEC, OpenAI en decisiones, y Claude con ficheros en el código.
     Resolución: la SPEC y las decisiones describen lo que hay en el código, y lo descartado queda como alternativa con su porqué.
  2. Las ramas apiladas (Cursos → Inicio → Lección → Perfil) no tenían PR y su trabajo no estaba en `main`.
     Resolución: un PR por rama, fusionados en orden; la regla queda en `AGENTS.md`.
  3. Para el panel de tutores hay que sumar datos de todos los alumnos, pero el progreso vive en cada móvil.
     Resolución: los móviles envían recuentos anónimos a nuestra API, que los suma en SQLite (un solo fichero, sin servidor aparte).
  4. Con el progreso solo en el móvil, la demo empezaba vacía y el alumno no podía cambiar de móvil.
     Resolución: Andrés decidió guardar también las cuentas y el progreso en esa base de datos SQLite. Basta con añadir un almacén que habla con la API, porque los servicios ya guardaban a través de uno intercambiable. El catálogo sigue dentro de la app, y los recuentos del panel van en una tabla aparte, sin identificar a nadie.

## Test · Banco de preguntas · 29/11/2026

- **Quién y con qué:** Andrés, con Claude Opus 5.5 en T3 Code. Antes de escribir, el agente revisó si el diseño se sostenía y dio un informe con 8 puntos ordenados por gravedad. Después añadió el paso de preguntas al pipeline del catálogo. [Instrucciones](agents/banco-preguntas-instrucciones.md) · [Ficha](agents/banco-preguntas.md)
- **Qué se hizo:**
  - Andrés validó un piloto (1.2 y 3.3) y con él decidió el diseño del test: un test **fijo** de 8 preguntas clave, cada una con 3 variantes para que repetir el test no sirva para memorizarlo; se aprueba con 6, y vale igual antes y después del vídeo.
  - El resto del banco queda para Repaso. La 1.1 no tiene test.
  - Tres subagentes escribieron las otras 12 lecciones y otros cuatro verificaron las 390 preguntas contra el texto de su tramo.
- **Cómo se comprobó:**
  - El validador del pipeline da 0 errores.
  - Los verificadores no encontraron nada inventado ni ninguna respuesta incorrecta.
  - Pasan 43 pruebas de Node, también sin red: las 39 de antes y 4 nuevas del banco.
- **Tokens:** unos 26,5 M (Opus 5.5), casi todo lectura de caché. Escribir y verificar cuesta unos 0,6 M por lección y se paga una vez. En la app, el test cuesta **0 € por alumno y mes**.

### Problemas

  1. Con preguntas en el banco, Lección solo deja completar una lección aprobando el test, y fallaban 7 de las 39 pruebas.
     Resolución: Andrés decidió que sea así (aprobar para avanzar), y se ajustaron las pruebas.
  2. Si el test sale al azar de 15–20 preguntas, cada alumno hace uno distinto y se puede repetir hasta acertar.
     Resolución: un test fijo de 8 preguntas clave con 3 variantes cada una.
  3. Al principio, en algunas preguntas la opción correcta era claramente la más larga o la única distinta, y eso daba una pista.
     Resolución: los verificadores y el agente corrigieron unas 40, y el validador avisa si vuelve a pasar.
  4. `pipeline export` solo escribe en la rama `Catalogo`.
     Resolución: se exporta en `Catalogo` y se fusiona en `Test-de-la-lección`, como pide `AGENTS.md`.

## Test · Servicio de la lección · 29/11/2026

- Sebastián, con GPT-6 en Codex Desktop, incorporó el test de ocho preguntas y su integración con Lección y Perfil para la Issue #5.
- El servicio baraja las opciones, permite volver al intento tras repasar un tramo y usa el resultado guardado en `/intentos` para confirmar la lección. [Contrato de Test](src/test/README.md)
- Pasaron 46 pruebas de Node. El banco real y un transporte en memoria permitieron comprobar un suspenso con cinco aciertos, un aprobado con seis y los aciertos en Perfil.
- El test en la app consume 0 € de inferencia por alumno y mes.

### Problemas

1. Lección mostraba las 30 preguntas del banco de la `1.2`.
   **Resolución:** contar las ocho claves del test con `getTestSlots`.
2. La rama `Cuentas` aún carece de la API.
   **Resolución:** verificar el contrato con un transporte de prueba. Quedan pendientes el servidor real, los recuentos de fallos y la comprobación en Expo Go.

## Test · Integración HTTP con Cuentas · 29/11/2026

- Sebastián, con GPT-6 en Codex Desktop, corrigió el adaptador de intentos del PR #24 para compartir el transporte autenticado de Cuentas con Test y Perfil. [Contrato de Test](src/test/README.md)
- Las pruebas con transporte en memoria cubren la apertura de la lección `1.2`, el intento anterior, el suspenso con 5/8, el aprobado con 6/8 y el error HTTP 401. También comprueban los índices del catálogo y el porcentaje de Perfil.
- Pasaron 47 pruebas en Test a partir de `4509512` y 51 al combinar la corrección con Cuentas `7cb20ea` en una copia temporal. Ambas suites pasaron con la red aislada. La integración con el servidor queda pendiente de las rutas de intentos.

### Problemas

El GET 200 devolvía el objeto `{ status, body, etag }` donde Test esperaba una lista. También fallaban el guardado y la consulta de aciertos. **Resolución.** El adaptador devuelve el cuerpo de las respuestas 2xx y conserva el código y el mensaje cuando la API responde con un error. La reproducción ahora devuelve `[]`.

## Test · Verificación con SQLite · 29/11/2026

- Sebastián, con GPT-6 en Codex Desktop, actualizó la rama de Test con la API de Cuentas integrada en `main`.
- Se comprobó el recorrido después del vídeo con el catálogo real. El fallo abrió su tramo, se conservó la respuesta al volver y el aprobado con 7/8 llevó a la lección 2.1.
- Pasaron 61 pruebas de Node. En ese recorrido, SQLite guardó ocho respuestas y un fallo anónimo, y Perfil mostró un 88 % de aciertos.

### Problemas

La prueba de integración cubría la entrada antes del vídeo. **Resolución.** Se añadió el recorrido desde el fin del vídeo hasta Perfil y el recuento por tramo.

## Cuentas · 29/11/2026

- Sebastián trabajó con Codex Desktop (GPT-6) para implementar los dos primeros criterios de la issue #1. El plan de GPT-6.2 Astra con esfuerzo alto se conserva en el repositorio. [Plan de Cuentas](agents/cuentas-instrucciones.md)
- La API guarda las cuentas en SQLite, deriva la contraseña con una sal por cuenta y reconoce al alumno por el token. Cursos, Inicio, Lección y Perfil comparten el progreso y los ajustes mediante los almacenes HTTP. El borrado de ajustes conserva la cuenta y los marcadores.
- Dos clientes independientes recuperaron la lección `1.1` en el segundo `42.5` y el short guardado, incluso tras reabrir SQLite. Se comprobaron el aislamiento entre alumnos, el borrado repetido y los cambios concurrentes con versiones HTTP.
- Pasaron 43 pruebas con Node 22.23.1 y la red aislada. También se comprobó el arranque y el registro por HTTP local. La prueba en teléfonos queda con la integración de interfaz. [Comandos y contrato](api/README.md)

### Problemas

El banco y `findQuestion` seguían fuera de `main` tras actualizar las referencias. **Resolución.** Se verificaron primero registro, progreso y perfil. Los intentos, los recuentos de fallos y las cuentas de demo quedan pendientes de la integración del banco. [PR #24](https://github.com/and2loop/hackathon-grupo-d/pull/24)

## Cuentas · Intentos y demo · 29/11/2026

- Sebastián continuó el PR #26 con GPT-6 en Codex Desktop, a partir del plan de GPT-6.2 Astra con esfuerzo alto. Integró el banco de preguntas y el servicio de Test de `main`. [Plan y verificación previa](agents/cuentas-instrucciones.md)
- Perfil muestra dónde se guardan los ajustes y el progreso según el almacén conectado. La API corrige y guarda los intentos y suma los fallos por tramo y día en una tabla aparte.
- Pasaron 60 de 60 pruebas con Node 22.23.1 y la red aislada. Por HTTP local, un test de la `1.2` con 6/8 avanzó a la `2.1`. Una segunda sesión leyó el intento y Perfil mostró 75 %. La actualización de una base anterior conservó la cuenta, los ajustes y el progreso.
- La cuenta con avance retomó la `3.2` en 118 s después de mover el marcador desde 96 s, repetir la preparación y reiniciar la API. Conservó el intento de 5/8 y tres fallos. La cuenta nueva siguió sin cursos, continuación ni intentos. Pendiente en teléfonos con la integración de interfaz.
- Las operaciones de la API y la preparación de la demo tienen un coste de inferencia de 0 €. [Arranque y cuentas de demo](api/README.md)

### Problemas

1. La fusión tenía conflictos en la bitácora y el índice de recursos. **Resolución.** Se conservaron las entradas de Cuentas y Test y se reunieron los contratos de ambos.
2. Privacidad indicaba AsyncStorage con el montaje HTTP. **Resolución.** Los almacenes proporcionan los datos de almacenamiento y destinatarios. La prueba de Perfil cubre los dos montajes.
3. Una interrupción al preparar una cuenta podía dejar una preparación a medias. **Resolución.** Se guardan juntos la cuenta, su marca de demo y sus datos iniciales. Si falla una escritura, se revierte esa cuenta completa y el comando se puede repetir.

## Estadísticas · 30/11/2026

- Con GPT-6 en Codex se implementaron la cola de eventos, las tres rutas y el panel de tutores de la issue #19. [Plan de trabajo](agents/estadisticas-instrucciones.md)
- El panel muestra los tramos, el minuto y las lecciones más saltadas. Oculta los grupos con menos de cinco eventos. La demo carga por comando los recuentos de 1.200 alumnos simulados. [Instrucciones](api/README.md#estadísticas-y-panel-de-tutores)
- Pasaron 65 pruebas con Node y la red aislada. Una petición HTTP con un test de la lección 3.2 elevó de 157 a 158 los fallos del tramo «Qué es una estructura de control» a 00:21. El panel se actualizó sin recargar la página y se comprobó en el navegador a tamaño móvil.
- La analítica consume 0 € de inferencia por alumno y mes.

### Problemas

La interfaz Expo aún no estaba en el repositorio. **Resolución.** Se verificó la demo por HTTP y en un navegador a tamaño móvil, según el acuerdo de alcance. La comprobación física queda para la integración de la app.

## Resumen semanal · 30/11/2026

- Con MiMo v2.6 Flash en OpenCode se implementó el resumen semanal para tutores de la issue #20, sobre la rama `Estadisticas`. `GET /resumen` reutiliza los recuentos existentes, toma los 3 tramos más fallados y devuelve el texto del modelo con su título, su minuto y su resumen. [Plan de trabajo](agents/resumen-instrucciones.md) · [Contrato](api/README.md#resumen-semanal-para-tutores)
- Al modelo solo llegan el periodo y, por tramo, título de la lección, título del tramo, minuto, recuento y resumen del catálogo: ni `studentId`, ni nombre, ni usuario (SPEC §7). El modelo de demo es extractivo, cuesta 0 € y pega el resumen del tramo literal, así que no inventa causas. El modelo real sigue por definir.
- El panel pinta el resumen con su periodo al cargar y al cambiar de fecha; el sondeo de dos segundos solo refresca los recuentos. El texto se guarda en memoria por periodo y recuento para no repetir llamadas al modelo.
- Pasaron 73 pruebas con Node y la red aislada (65 de Estadísticas más 8 nuevas). Se comprobó por HTTP local el texto con los tres tramos, el `503` sin modelo y el `403` desde fuera del ordenador de la demo.

### Problemas

1. La issue #20 depende del #19, que sigue sin fusionar (PR #29). **Resolución.** Se creó `Resumen-semanal` desde `origin/Estadisticas` y el PR apunta a esa rama, para revisar cada issue por separado y fusionar en orden.
2. `createApiServer(db)` no admitía opciones y las pruebas compartidas creaban el servidor sin poder inyectar el modelo. **Resolución.** `conServidor(t, opciones)` se las pasa al servidor y `reopen()` las conserva. Las pruebas existentes siguen igual.
3. En la prueba de la caché, repetir el mismo recuento chocaba con la clave única de la tabla. **Resolución.** El ayudante de pruebas suma 1 cuando la fila ya existe, como haría un evento nuevo.
4. No estaba decidido cada cuánto se pedía el resumen, y cada consulta puede costar inferencia. **Resolución.** Se pide una vez al cargar y al cambiar de periodo, no en el sondeo de dos segundos.

## Tutor digital · 30/11/2026

- Pedro, con la ayuda de un agente de IA (MiMo en OpenCode), implementó el tutor digital de la [Issue #7](https://github.com/and2loop/hackathon-grupo-d/issues/7) en la rama `Repaso-tutor`. [Plan](agents/tutor-instrucciones.md) · [Contrato](src/tutor/README.md)
- `POST /tutor` en la API: valida la pregunta, borra emails, teléfonos y DNI, añade el texto de la lección y llama al modelo con un límite de 20 mensajes por alumno y día. El modelo está por definir, así que la API lleva uno de demostración inyectable (`createApiServer(db, { modelo })`): extractivo, responde con el tramo que encaja y cita «Ver MM:SS». Cuesta 0 € y no necesita claves.
- En la app, `src/tutor` guarda la conversación en el móvil (`createAsyncStorageConversationStore`), envía la pregunta con los últimos 4 mensajes y ofrece `deleteHistory`, que Perfil ya conecta en «Mis datos y privacidad». La API no guarda el texto del chat, solo el contador del día.
- Se comprobaron 74 pruebas sin red: 60 de la suite general y 14 nuevas del tutor con su propio cargador (cita al minuto, nada de datos personales hacia el modelo, límite, lecciones y campos inválidos, historial y borrado).
- Queda la pantalla del chat en `User-interface` (mockup Repaso tutor 3) y probarla en Expo Go.

### Problemas

1. `loadTranscript` fallaba en Node con `require is not defined`: el catálogo carga las transcripciones con `require`, que Metro sí tiene pero Node no en un módulo ES.
   **Resolución:** el cargador de `tests/tutor` inyecta `createRequire` en el catálogo; documentado en Errores aprendidos.
2. El tutor citaba tramos para preguntas fuera de tema («¿Quién ganó el partido ayer?»).
   **Resolución:** la lista de palabras vacías estaba escrita con tildes que la normalización ya había quitado; ahora exige además que la pregunta toque el título o el resumen de algún tramo.
3. La limpieza de teléfonos no borraba nada: la expresión exigía prefijo 6–9 en los dos grupos de tres cifras.
   **Resolución:** solo el primer grupo lleva prefijo; la prueba cubre «612 345 678».
4. La rama remota `Repaso-tutor` estaba por detrás de `main`.
   **Resolución:** se creó la rama local desde `origin/Cuentas` ya fusionado en `main` (PR #26), que es lo que pide la issue.

## Repaso-tests · 30/11/2026

- Pedro, con MiMo en OpenCode, implementó el generador de tests de repaso de la Issue #18 siguiendo el plan de [instrucciones](agents/repaso-tests-instrucciones.md). [Contrato de Repaso](src/repaso/README.md) · [PR #31](https://github.com/and2loop/hackathon-grupo-d/pull/31)
- `createRepasoService({ attempts, random })` ofrece el listado de lecciones con banco, el generador (primero los fallos, del más reciente al más antiguo), la corrección con «Ver MM:SS», el destino del vídeo, el guardado con `kind: 'review'` y el historial con nota. Usa el mismo transporte de intentos que Test y Perfil; sin IA en tiempo real (0 €) y sin tocar el progreso.
- Pasaron 70 pruebas de Node con la red aislada: las 60 de `main` más las 10 nuevas de `tests/repaso`, que incluyen una contra la API real de Cuentas.
- Pendiente: la pantalla del generador en `User-interface`.

### Problemas

1. `history` devolvía todas las respuestas como falladas al filtrar mal el array.
   **Resolución:** filtrar con `correct === false` antes de montar `failed`; una prueba de integración lo dejó en evidencia.
2. En `lessonIds` se coló el `.filter` dentro de `new Set(...)`, que no tiene `filter`.
   **Resolución:** cerrar el `Set` primero y filtrar después el array de ids.
3. El helper de respuestas usaba un `studentId` fijo y la prueba contra la API real fallaba con la sesión del registro.
   **Resolución:** el helper recibe el alumno como parámetro opcional.

## Shorts · 29/11/2026

- Pedro, con la ayuda de un agente de IA (MiMo en OpenCode), creó el servicio del feed de Shorts en la rama `Shorts` para la [Issue #4](https://github.com/and2loop/hackathon-grupo-d/issues/4). [Plan](agents/shorts-instrucciones.md) · [Contrato](src/shorts/README.md)
- `createShortsService({ courses, lesson })` devuelve el feed de una lección o de los 51 shorts del curso, con `title`, `reason`, `clipIndex`/`clipCount` y el short en el que iba el alumno. `moveTo` lo guarda con `saveLessonPosition` en modo `shorts`, y `adjacentShort` da el siguiente y el anterior para el deslizamiento. «Ver en el vídeo» abre el trozo completo y «Preguntar al tutor» devuelve su destino con el tramo del short.
- Se comprobaron 56 pruebas de Node con la red aislada: 47 que ya había y 9 nuevas (los 51 shorts repartidos en 15 lecciones, el orden del feed, el guardado y la reanudación tras reabrir el almacén, y los errores). Todo funciona sin red y con coste de inferencia de 0 €.
- Queda la pantalla con el deslizamiento en `User-interface` y probarla en Expo Go.

### Problemas

1. Para el feed del curso habría que leer las 15 lecciones para saber dónde seguía el alumno.
   **Resolución:** usar `courses.getResumeTarget(studentId, courseId, 'shorts')`, que ya devuelve el short guardado de la lección de reanudación.
2. «Ver en el vídeo» abría el segundo exacto del clip en vez de su trozo.
   **Resolución:** en Shorts, `fullSegment` vale `true` por defecto; el segundo exacto se pide a mano.
3. La rama `Shorts` estaba por detrás de `main`.
   **Resolución:** se recreó desde `main` actualizado, como pide AGENTS.md.

## Interfaz · Base de la app · 30/11/2026

- Andrés, con Claude Code (Claude Opus 5.5), creó la base de la app en `app/`: Expo SDK 58, Expo Router, la barra inferior, la sesión, el montaje de todos los servicios y la pantalla de entrar. [Plan y reparto](agents/user-interface-instrucciones.md) · [README de la app](app/README.md)
- Las pantallas se reparten en hilos que no se tocan entre ellos: Inicio y Cursos, Lección y Test, Shorts, Repaso y tutor, Perfil, y demo y presentación.
- Se comprobó que la app empaqueta para Android y web (`npx expo export`). El montaje de los servicios se probó en Node contra la API real: registro, inscripción, ficha, test, shorts, tutor, Perfil, Repaso y analítica.
- Se añadió `flake.nix` con Node 22, para no depender de instalaciones globales.

### Problemas

1. La app vive en `app/` y la lógica en `src/`, fuera del proyecto Expo. **Resolución.** `metro.config.js` vigila la raíz del repo y busca los paquetes en `app/node_modules`.
2. El ejemplo de montaje de `api/README.md` usaba el tutor antes de crearlo. **Resolución.** `app/src/servicios.js` crea el tutor antes y se lo pasa a Perfil.

## Interfaz · Pantallas · 30/11/2026

- Andrés coordinó 5 hilos en paralelo en **T3 Code** con **Claude Code (Claude Opus 5.5)** para construir las pantallas de la app Expo (combinación `agrupado-p480-22331131`), cada uno en su rama y sin tocar ficheros compartidos:
  - **Inicio y Cursos** ([PR #35](https://github.com/and2loop/hackathon-grupo-d/pull/35), [plan](agents/ui-inicio-cursos-instrucciones.md)): tarjeta grande de «Continuar» con miniatura ligera y tiempo restante, descubrimiento, cuadrícula de «Mis cursos» con anillo de avance hecho con `View` y temario `/curso/[courseId]`.
  - **Shorts** ([PR #37](https://github.com/and2loop/hackathon-grupo-d/pull/37), [plan](agents/ui-shorts-instrucciones.md)): feed vertical a pantalla completa (`FlatList` paginada) con un solo reproductor activo a la vez, guardado de posición, analítica `short_visto` y saltos a «Ver en el vídeo» y «Preguntar al tutor».
  - **Repaso y tutor digital** ([PR #38](https://github.com/and2loop/hackathon-grupo-d/pull/38), [plan](agents/ui-repaso-instrucciones.md)): pestaña Repaso con selector «Tests | Tutor», generador por módulos (primero los fallos), historial con «Ver MM:SS» y chat del tutor (en la pestaña y en `/tutor`) con el aviso «El tutor digital no sabe quién eres».
  - **Lección y Test** ([PR #39](https://github.com/and2loop/hackathon-grupo-d/pull/39), [plan](agents/ui-leccion-test-instrucciones.md)): reproductor en el segundo pedido, guardado en cola del marcador, apartados con salto, fin del vídeo y test de 8 preguntas con explicación, «Ver MM:SS» sin perder el intento y avance al aprobar con 6.
  - **Perfil y privacidad** ([PR #40](https://github.com/and2loop/hackathon-grupo-d/pull/40), [plan](agents/ui-perfil-instrucciones.md)): resumen de cursos, lecciones y % de aciertos, ficha de datos y borrado por partes (ajustes y chat del tutor), avisos, cuenta en solo lectura y cierre de sesión; sin Certificados.
- En paralelo, el hilo **Demo y presentación** ([PR #36](https://github.com/and2loop/hackathon-grupo-d/pull/36)) dejó `scripts/demo.sh`, el guion de 5 minutos en `docs/demo.md` y el deck de 3 diapositivas.
- En la integración se fusionaron todos los PR en `main`, se añadió CORS a las rutas del alumno en la API (manteniendo `/panel`, `/estadisticas` y `/resumen` solo locales) y se unificó el reproductor web en `app/src/componentes/VideoYouTube.web.js` (usado por Lección y Shorts).
- **Cómo se comprobó:** `npx expo export --platform android` sin errores tras cada fusión, 96 pruebas en la suite general (incluidas 3 nuevas de CORS) y 15 en la del tutor, y recorrido en el navegador contra la API real (Inicio, Cursos, Lección, Test, Shorts, Repaso, Tutor y Perfil). Queda la comprobación final en el móvil con Expo Go.

### Problemas

1. **La API no enviaba cabeceras CORS**, así que la app en el navegador (`npx expo start --web`, otro puerto) no podía entrar y cada hilo tuvo que usar un proxy local fuera del repo. En Expo Go no afecta.
   **Resolución:** `api/server.js` añade `Access-Control-Allow-Origin: *`, permite `Authorization`, `Content-Type`, `If-Match` e `Idempotency-Key`, expone `ETag` y responde `204` a `OPTIONS` solo en las rutas del alumno, sin abrir `/panel`, `/estadisticas` ni `/resumen`. Cubierto con `tests/cuentas/cors.test.mjs`.
2. **El reproductor de YouTube no empaquetaba en web:** `react-native-youtube-iframe` pide `react-native-web-webview`, que no está en `app/package.json`. Shorts lo rodeó con un reproductor propio y Lección lo instaló con `--no-save` para probar.
   **Resolución:** se creó `app/src/componentes/VideoYouTube.web.js` común (API de iframes de YouTube, sin dependencias nuevas y con la misma interfaz que `VideoYouTube.js`), se borró la copia de Shorts y Lección y Shorts importan `VideoYouTube` sin extensión.
3. **`pkill -f api/start.mjs` en un hilo mataba las API de los demás hilos en paralelo.**
   **Resolución:** parar siempre cada proceso por su PID y dejarlo documentado en `AGENTS.md`.
4. **`CI=1 npx expo start` desactivaba la vigilancia de ficheros** y Metro seguía sirviendo código antiguo tras editar.
   **Resolución:** arrancar Expo sin `CI=1` y añadir el aviso a `AGENTS.md`.

## Interfaz · Rediseño visual fiel a los mockups · 30/11/2026

- Rediseño visual completo de las 8 pantallas y subpantallas de `app/` fiel a la combinación `agrupado-p480-22331131` (con Claude Opus 5.5 y Gemini 4 Neon en T3 Code), manteniendo intacta toda la lógica, el reproductor anti-adelanto (`BarraVideo`) y el auto-avance de Shorts.
- Se añadió `react-native-svg` (incluido en Expo Go SDK 58) para sustituir todos los caracteres Unicode por iconos vectoriales (`Icono.js`) y un anillo de avance SVG (`AnilloAvance.js`).
- Se añadió la cabecera con marca **480 Academy** y campana (`Cabecera.js`), la barra inferior en forma de **isla flotante** animada (`Isla.js`) con margen inferior automático en todas las pantallas y el chat, sombras sutiles y tarjetas/grupos estilo iOS.
- **Cómo se comprobó:** revisión visual en tamaño móvil (Pixel 7) en el navegador contra la API temporal en todas las pantallas (Entrar, Inicio, Cursos, Temario, Lección, Test, Shorts, Repaso Tests, Tutor, Perfil y Privacidad), 96/96 pruebas en la suite general, 18/18 en la del tutor y empaquetado con `npx expo export --platform android` y `--platform web`.

### Problemas

1. **Al pulsar la isla flotante no cambiaba de pestaña.** En Expo Router 58, `<Tabs tabBar={...}>` entrega `emitter` y `navigateToTab` en lugar de `navigation`.
   **Resolución:** `IslaNavegacion` usa `emitter.emit` y `navigateToTab` (con respaldo a `navigation`) y `useNativeDriver: Platform.OS !== 'web'`.
2. **Avisos de React en web con `react-native-svg` (`accessibilityElementsHidden`, `importantForAccessibility` y `transform-origin`).**
   **Resolución:** `Icono.js` usa `aria-hidden` en web y `AnilloAvance.js` rota `<Svg>` con `style={{ transform: [{ rotate: '-90deg' }] }}`.
3. **Botón de play central en el vídeo de Lección con bajo contraste.**
   **Resolución:** círculo blanco con icono oscuro y sombra suave (`.vp` del mockup) en `VideoYouTube.js` y `VideoYouTube.web.js`.

## Interfaz · Pulido del «feeling» y fallos del mockup · 30/11/2026

- Andrés eligió los puntos de una auditoría de «buen feeling» y simplicidad y añadió fallos que veía en su móvil. Lo hizo Claude Opus 5.5 en T3 Code, en la rama `UI-pulido-feeling`. Plan en [agents/ui-pulido-instrucciones.md](agents/ui-pulido-instrucciones.md).
- **Respuesta al tocar:** vibración suave (`expo-haptics`) y botones y tarjetas que se hunden con un muelle. Píldoras que se deslizan en los segmentados, barras y anillos animados, historial y fichas que se despliegan con animación, transición entre preguntas, pequeña celebración al aprobar y puntos animados en el tutor.
- **Carga y gestos:** siluetas de carga con la forma de cada pantalla y arrastrar para actualizar en Inicio, Cursos, Temario y Perfil. Zonas táctiles de al menos 44 px.
- **Fallos del mockup corregidos:**
  - la campana ya no lleva el punto de «sin leer»;
  - Lección cambia el acceso «Vídeo» repetido por Shorts · Test · Tutor y quita el reloj que no se movía;
  - la corrección del test va debajo de la pregunta;
  - con un curso, la tarjeta ocupa todo el ancho;
  - verde más legible en barras y anillos;
  - los dos tests usan las mismas piezas;
  - Repaso tiene «Repasar mis fallos» en un toque;
  - el tutor sugiere preguntas;
  - Privacidad usa fichas plegables.
- **Lo que pidió Andrés:**
  - el lema de Entrar habla de formación en tecnología con certificado;
  - los avisos de privacidad repetidos salen de Entrar y del tutor y se quedan solo en Perfil;
  - el % se centra en el anillo;
  - la barra de Shorts es más fina y no tiene punto;
  - hay control de volumen y pantalla completa en horizontal;
  - el teclado ya no tapa el chat en Android.
- **Cómo se comprobó:** 96/96 pruebas en la suite general y 18/18 en la del tutor, `npx expo export --platform android` sin errores y revisión en el navegador a 390 × 844 contra una API temporal (Entrar, Inicio, Cursos, Lección, volumen, Repaso, test con fallo, tutor, Mis datos y Shorts). Falta probarlo en Expo Go: la vibración, el giro a horizontal y el teclado.

### Problemas

1. **En Android, el teclado tapaba el chat del tutor.** `KeyboardAvoidingView` solo estaba activo en iPhone y, con la pantalla de borde a borde de Android, la ventana ya no se encoge sola.
   **Resolución:** `behavior="padding"` en Android e iPhone (en Repaso, en `/tutor` y en Entrar).
2. **El % no salía centrado en el anillo en el móvil de Andrés.** Android añade relleno a la fuente y el tamaño de letra del sistema agrandaba el número.
   **Resolución:** `includeFontPadding: false`, `allowFontScaling={false}` y un `lineHeight` fijo en `AnilloAvance`.
3. **La cuenta atrás de Shorts se reiniciaba en cada pintado.** La lista crea `onSiguiente` en cada render.
   **Resolución:** el velo final guarda la función en una `ref`.
4. **En el móvil salía «No se ha podido acceder al progreso guardado» y solo funcionaba Repaso.** La API del puerto 3000 estaba apagada. Repaso funcionaba porque sus lecciones salen del catálogo de la app. El mensaje hacía pensar que el progreso se había perdido, y con una base nueva el token guardado ya no valía, pero la app no volvía a Entrar.
   **Resolución:** si la API no responde, la app dice «No hay conexión con el servidor» y que el progreso no se ha perdido. Si responde 401, en cualquier pantalla, cierra la sesión y vuelve a Entrar con «Tu sesión ha caducado».

## Interfaz · Reproductor probado en el móvil · 30/11/2026

- Andrés vio en su móvil que el reproductor no funcionaba y el % del anillo salía descuadrado. Claude Opus 5.5 en T3 Code lo probó **tocando el móvil de Andrés por USB** (`adb`: toques, deslizamientos y capturas) con un Metro de la rama.
- **Comprobado en el móvil (Realme, Android 15, Expo Go):** el vídeo arranca, se salta el anuncio, pausa y reanuda tocando el vídeo y con la barra, silencia y quita el silencio, y entra y sale de la pantalla completa en horizontal sin recargarse. El vídeo de Lección se queda fijo arriba al desplazar, el 47 % sale centrado y en Shorts se pasa solo al siguiente clip.
- Pruebas: 96/96 en la suite general y 18/18 en la del tutor; `npx expo export --platform android` sin errores.

### Problemas

1. **El % salía debajo del anillo y el ▶ blanco, arriba del vídeo.** React Native 0.88 ha quitado `StyleSheet.absoluteFillObject`: en el móvil vale `undefined` (en el navegador aún existe, por eso no se veía al probar en web).
   **Resolución:** `...StyleSheet.absoluteFill` en los 4 sitios.
2. **El vídeo no arrancaba y salía el botón rojo de YouTube.** Android solo deja arrancar un vídeo con un toque real dentro del reproductor, y nuestra capa encima lo tapaba.
   **Resolución:** antes del primer toque y durante los anuncios, los toques llegan a YouTube; cuando el vídeo avanza, vuelve nuestra capa.
3. **No se podía pausar ni cambiar el volumen.** `react-native-youtube-iframe` 2.4.1 manda las órdenes en JSON, pero su página remota solo entiende textos sueltos, y en Android el mensaje llega a `document`.
   **Resolución:** un puente inyectado en la página llama al reproductor directamente.
4. **Los anuncios no se podían saltar.** Al dejar pasar los toques durante el anuncio, «Saltar» funciona. Tocar el anuncio en sí abre la app de YouTube: es de YouTube y no se puede evitar con vídeos ajenos.
5. **La pantalla completa abría otro reproductor y volvía a salir un anuncio.**
   **Resolución:** el vídeo de Lección va fijo arriba y la pantalla completa amplía ese mismo reproductor.

## Certificados · 30/11/2026

- Sebastián ejecutó con Codex Desktop (GPT-6) el plan de GPT-6.2 Astra con esfuerzo alto. Se registró la ampliación de 480 y se concentró la implementación en `codex/certificados`. [Plan](agents/certificados-instrucciones.md)
- La API acredita las 15 lecciones, emite una ficha por edición y conserva las revocaciones. Perfil muestra la ficha del alumno. El verificador consulta la relación vigente con la empresa y 480 gestiona altas, bajas y sustituciones desde la herramienta interna. [Contrato](api/README.md#certificados-de-curso-y-verificación-empresarial)
- Pasaron 101 pruebas generales y 18 del tutor con la red aislada. En navegador local se aprobó la última lección con 8/8, se emitió y recuperó el código, se cotejó el titular, se comprobó un código desconocido y se reintentó tras un corte de conexión. También se verificaron la revocación y el cambio de cuenta.
- Tras incorporar el PR #45 pasaron de nuevo ambas suites, se empaquetó Expo para Android y web y se volvió a abrir la ficha a 390 píxeles. Pendientes el recorrido en Expo Go y la verificación desde otro dispositivo en el dominio HTTPS oficial. Coste de inferencia adicional de 0 €.

### Problemas

1. Había dos ramas locales para el encargo. **Resolución.** La rama de planificación se conservó como referencia y la implementación partió de `origin/main` en `codex/certificados`, con el plan adjunto como versión de trabajo.
2. El pulido de Interfaz entró en `main` durante la implementación. **Resolución.** Se actualizó la rama con esa versión, se instalaron las dependencias del nuevo árbol y se repitieron las comprobaciones.

## Certificados · Firma y fecha de finalización · 30/11/2026

- Sebastián y Codex Desktop (GPT-6) ampliaron la ficha con nombre y apellidos y la fecha en que el progreso y los aprobados acreditan el fin del curso. La fecha se conserva al reemitir o sustituir.
- 480 Academy custodia en SQLite la clave privada cifrada de cada certificado Ed25519. El titular recibe la pública, que comparte con el código. El verificador contrasta la huella y la firma antes de mostrar la ficha oficial.
- Pasaron 104 pruebas generales y 18 del tutor con la red aislada y se empaquetó Expo para Android y web. En navegador a 390 píxeles se emitió la ficha, se copió el código completo, se verificó la firma y se rechazó una clave alterada.
- Pendientes la configuración del secreto de cifrado en el entorno de 480 y la comprobación en Expo Go. [Custodia y verificación](api/README.md#firma-y-custodia-de-las-claves)

### Problemas

1. El progreso anterior no registraba la fecha de finalización. **Resolución.** Se guarda en la API al cumplirse la regla. Las fichas históricas sin ese dato muestran «Fecha no registrada».
2. La actualización de Interfaz y la rama de certificados añadían texto al final de la bitácora. **Resolución.** Se conservaron ambas entradas.

## Certificados y Panel · Demo, verificador y estadísticas simples · 30/11/2026

- Andrés integró el PR #46 sobre `main` en una rama nueva (`Certificados-demo-y-panel`) con Gemini en T3 Code y completó lo pendiente del issue #49 para la demo.
- **API y demo de certificados:** `api/demo-certificados.js` y `api/preparar-certificados-demo.mjs` crean de forma idempotente `empresa-demo`, un alumno a 1 lección de completar Java (14/15 lecciones + 13/14 tests aprobados) y un administrador de empresa. `scripts/demo.sh` genera/carga automáticamente `CERTIFICADOS_CLAVE_CIFRADO` fuera del repo (`~/.local/state/480-academy/certificados.key`, permisos `600`) y muestra las URLs de `/panel` y `/empresa/verificar`.
- **Panel de tutores y verificador:** `/panel` añade 4 tarjetas KPI simples (fallos, saltos, tramo más difícil, muestra), filtros rápidos (7 días, 30 días, todo), barras horizontales `<progress>` (sin estilos inline, compatible con CSP estricta), tarjetas para los 3 tramos del resumen semanal y acceso directo a `/empresa/verificar`. `/empresa/verificar` y las pantallas móviles de Certificados (`app/src/app/certificados/`) se rediseñaron con la identidad visual de 480 Academy.
- **Cómo se comprobó:** 105/105 pruebas en la suite general (incluida la nueva `tests/certificados/demo.test.mjs`), 18/18 en la del tutor, `npx expo export --platform web` y `--platform android`, y recorrido visual completo en navegador (panel, app a 390×844 desde 14/15 hasta emisión del diploma y verificación Ed25519 en `/empresa/verificar`).

### Problemas

1. **En el panel de tutores, el badge del primer ranking mostraba «lecciones» en vez de «tramos».** Al construir el objeto de cada ranking faltaba conservar la propiedad `id`.
   **Resolución:** se añadió `id` al mapeo de `rankings` en `api/panel/actualizar.js` y se comprobó en navegador.
2. **En `/empresa/verificar`, el botón «Salir del verificador» quedaba pegado al campo del código al saltar de línea.**
   **Resolución:** se añadió espacio inferior y ancho flexible en `.consulta-cabecera` de `api/empresa-web/verificar.css`.
