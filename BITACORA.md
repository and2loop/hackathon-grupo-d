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
