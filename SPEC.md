## 1. El alumno y su problema
  La solución es para los alumnos de 480 Academy que hacen los cursos online, sobre todo desde el móvil.
  Hoy muchos se saltan los vídeos, ya sea por aburrimiento, por costumbre (están acostumbrados a contenido corto) o porque el contenido es poco dinámico.

## 2. Flujo del alumno

  ![Boceto del flujo del alumno](docs/img/flujo-alumno.jpg)

  El boceto es de la sesión 1. Las pantallas finales están en los [mockups](docs/mockups/README.md) (Agrupado · 480 original · `22331131`).

  1. **Entrada:** la primera vez, la app crea un identificador anónimo en el móvil y pide un nombre visible opcional. En el prototipo no hay usuario ni contraseña; en producción se entraría con la cuenta de 480 y la app solo recibiría un identificador.
  2. **Inicio:** retomar la lección a medias en un toque ("te quedan 6 min") y ver otros cursos.
  3. **Cursos:** los cursos del alumno con su avance; desde aquí se abre la siguiente lección.
  4. **Lección:** el vídeo, sus apartados con minuto y tres accesos: vídeo, shorts y test. "¿Ya sabes esto?" permite hacer el test antes y saltarse la lección.
  5. **Shorts:** los momentos clave de la lección en clips verticales que se pasan deslizando. Cada clip lleva a su trozo del vídeo o al tutor.
  6. **Test de la lección:** si fallas una pregunta, te dice qué minuto del vídeo volver a ver.
  7. **Repaso:** dos pestañas. *Tests*: un test de repaso de las lecciones que elijas y el historial de fallos. *Tutor*: chat sobre el curso con enlaces al minuto del vídeo.
  8. **Perfil:** el progreso (cursos, lecciones, % de aciertos) y "Mis datos y privacidad".

  La barra de abajo tiene cuatro accesos: Inicio, Cursos, Repaso y Perfil. Lección, Shorts y Test cuelgan de Cursos.

## 3. Respuesta a los problemas
  - **Los alumnos se saltan vídeos:** shorts con los momentos clave de cada lección, elegidos por la IA, y retomar el vídeo justo donde se dejó.
  - **Los itinerarios son iguales para todos:** el test de cada lección se puede hacer antes de verla; si se aprueba, la lección se salta.
  - **No saben si el alumno aprende:** un test por lección en el que cada fallo lleva al trozo exacto del vídeo que lo explica, y un repaso de los fallos. En producción, 480 vería qué trozos de vídeo se fallan más.
  - **El acompañamiento no llega a todos:** un tutor digital disponible siempre, limitado al temario y que responde enlazando al minuto del vídeo. Los 6 tutores quedan para las dudas que la IA no resuelve.

## 4. Historias de usuario
  | Como... | Quiero... | Para... | Prioridad (imprescindible / deseable / fuera) | Criterios de aceptación
  | --- | --- | --- | --- | --- |
  | Usuario | Acceder a un curso de la manera más eficiente | Tener un aprendizaje que sea amable con mi tiempo | deseable | Que desde Inicio pueda seguir por donde lo dejé con un toque
  | Usuario | Una interfaz accesible e intuitiva | Facilitarme el uso de la aplicación | imprescindible | Que se pueda llegar a todas las pantallas desde la barra de abajo y usarla con una mano
  | Usuario | Privacidad en mis datos | Que ninguna IA se aproveche de ellos | imprescindible | Que ni mi nombre ni mi email lleguen a la IA y que en Perfil pueda ver qué se usa y borrarlo
  | Usuario | Ver el contenido en vídeos cortos | Aprender sin tener que ver el vídeo entero | imprescindible | Que cada lección tenga sus shorts, se pasen deslizando y cada uno lleve a su trozo del vídeo
  | Usuario | Hacer un test al acabar cada lección | Saber si he entendido el contenido | imprescindible | Que si fallo una pregunta me lleve a la parte del vídeo donde se explica
  | Usuario | Hacer el test de una lección antes de verla | Saltarme lo que ya sé | deseable | Que si lo apruebo la lección cuente como hecha y pase a la siguiente
  | Usuario | Un tutor digital al que preguntarle dudas | Resolverlas sin tener que esperar a un tutor | imprescindible | Que responda solo sobre el temario del curso y la plataforma, y enlace al minuto del vídeo
  | Usuario | Generar un test de repaso de las lecciones que elija | Repasar lo que he fallado | deseable | Que las preguntas salgan del banco de la lección, primero las que fallé

## 5. Arquitectura

  ![Diagrama de arquitectura](docs/img/arquitectura.jpg)

  El diagrama en papel es de la sesión 1. Desde entonces cambiaron tres cosas: no hay base de datos (el catálogo va en ficheros y el progreso en el móvil), el tutor usa Claude a través de nuestra API en vez de una IA local, y no hay editor de vídeo (los shorts son trozos del vídeo de YouTube).

  ```mermaid
  flowchart LR
    subgraph Offline["Preparación del catálogo (una vez por vídeo)"]
      YT1[Subtítulos de YouTube] --> SEG[Claude: segmentador]
      SEG --> PREG[Claude: banco de preguntas]
    end
    SEG --> CAT[(Catálogo: manifest.json y transcripciones)]
    PREG --> CAT
    subgraph Movil["App en el móvil"]
      UI[Pantallas] --> SRV[Servicios: cursos, inicio, lección, test, repaso, perfil]
      SRV --> CAT
      SRV --> LOC[(Progreso en el móvil)]
    end
    UI --> YT2[Reproductor de YouTube]
    SRV -->|pregunta del tutor, sin datos personales| API[Nuestra API]
    API --> CL[Claude: tutor]
  ```

  - **App (Expo / React Native):** las pantallas de los mockups. Funciona en el móvil con Expo Go.
  - **Servicios** (`src/<pantalla>`): la lógica de cada pantalla, separada de la interfaz y con pruebas. Cada uno documenta en su README a qué llamará la pantalla.
  - **Catálogo** (`src/data`): el curso, sus tramos, shorts, preguntas y transcripciones en JSON, empaquetado en la app. Es el "fichero de configuración" que pide el cliente: no hay panel de administración.
  - **Progreso en el móvil** (AsyncStorage): avance, resultados de los tests, perfil y conversaciones con el tutor, guardados por identificador anónimo.
  - **YouTube:** reproduce los vídeos. Un short es el mismo vídeo entre un segundo de inicio y otro de fin, así que la app nunca aloja ni procesa vídeo.
  - **Nuestra API:** la única pieza en servidor. Guarda la clave de Claude, añade a la pregunta el texto de la lección, quita datos personales y limita el número de mensajes.
  - **Claude:** prepara el catálogo una vez (segmentador y banco de preguntas) y responde como tutor en tiempo real.

  **Integración con 480.** Hoy su plataforma no tiene API pública. Los servicios guardan el progreso a través de un "almacén" que se puede cambiar (`createAsyncStorageProgressStore`). En producción se cambia por uno que llame a la API de 480, sin tocar las pantallas, y el catálogo se exporta desde su plataforma con el mismo formato.

## 6. Modelo de datos y flujo hacia la IA

  **Entidades principales** (detalle en [src/data/README.md](src/data/README.md)):
  - **Alumno:** identificador anónimo creado en el móvil y nombre visible opcional. Sin email.
  - **Curso → Módulo → Lección:** una lección es un vídeo de YouTube (1.1, 1.2...).
  - **Apartado:** parte del temario dentro del vídeo.
  - **Tramo:** trozo de 30–90 s del vídeo con título y resumen. Es el destino de las preguntas falladas y del tutor.
  - **Short:** un momento clave dentro de un tramo, con su tipo (definición, error típico, ejemplo resuelto...) y una frase para el alumno.
  - **Pregunta:** pertenece a una lección y apunta al tramo que la explica.
  - **Progreso:** vídeo visto, lecciones completadas y respuestas de los tests, por alumno. Vive en el móvil.
  - **Conversación:** los mensajes con el tutor. Vive en el móvil.

  **Datos del alumno que salen hacia la IA:**
  - **Segmentador y banco de preguntas:** ninguno. Solo trabajan con el contenido del curso.
  - **Tutor:** la pregunta, los últimos 4 mensajes y la lección en la que está. Nuestra API añade el texto de esa lección y llama a Claude. A Claude no le llegan ni el nombre, ni el email, ni el identificador del alumno; nuestra API usa el identificador solo para limitar mensajes.

  **Cómo se cumple la privacidad** (hay menores y aplica el RGPD):
  - La app no pide email ni nombre real, y el progreso no sale del móvil.
  - Antes de llamar a Claude, la API borra lo que parezca un dato personal (emails, teléfonos, DNI) y la app avisa de no escribirlos en el chat.
  - En Perfil → "Mis datos y privacidad" se ve qué se guarda, para qué y quién lo recibe, y se puede borrar.
  - En producción: acuerdo de tratamiento de datos con el proveedor de IA y revisión de cuánto tiempo guarda las peticiones.

## 7. Agentes de IA

  | Agente | Qué hace | Modelo y por qué | Entrada | Salida | Límites
  | --- | --- | --- | --- | --- | --- |
  | Segmentador del catálogo ([ficha](agents/segmentador.md)) | Transcribe: limpia los subtítulos automáticos de YouTube con un glosario. Categoriza: propone el temario y divide cada vídeo en apartados, tramos de 30–90 s y shorts con los momentos clave | Claude Opus 5.5 en T3 Code, con 4 subagentes que verifican. Tiene que leer 3 h de transcripción con contexto y no inventar; se hace una vez por vídeo, así que prima la calidad | Subtítulos y metadatos de YouTube | `manifest.json` y transcripciones | No inventa contenido; corta por frases, nunca escribe tiempos a mano; una persona valida cada paso |
  | Banco de preguntas | Escribe 15–20 preguntas por lección, cada una enlazada al tramo que la explica | Claude Opus 5.5, por lo mismo: se hace una vez y una pregunta mal hecha enseña mal | Transcripción y tramos de la lección | `questions` en `manifest.json` | La respuesta tiene que estar en su tramo; el tramo tiene que existir; revisión humana |
  | Tutor digital | Responde dudas sobre la lección y la plataforma, enlazando al minuto del vídeo | Claude Haiku 5.5 a través de nuestra API: rápido en 4G y barato para 1.200 alumnos; el contexto es pequeño (una lección) | Pregunta, últimos 4 mensajes y texto de la lección | Respuesta y tramos citados ("Ver 03:12") | Solo temario y plataforma; sin datos personales; respuestas cortas; límite de mensajes por alumno y día |

  El test de repaso no usa IA en tiempo real: elige preguntas del banco, primero las que el alumno falló. Así es inmediato, cuesta 0 € y no puede inventar preguntas.

## 8. Contenido

  Hemos escogido el "MEGA Curso JAVA desde 0 [DAM - DAW]" del canal Aula en la nube. La app usa estos 15 vídeos, que forman el tema 1 del curso (introducción a la programación con pseudocódigo):
  - https://www.youtube.com/watch?v=NFDjCN4r_68&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu
  - https://www.youtube.com/watch?v=dfEEG4A_Hoo&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=2
  - https://www.youtube.com/watch?v=b003s0CJ2KU&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=3
  - https://www.youtube.com/watch?v=pgF8U9WxPts&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=4
  - https://www.youtube.com/watch?v=98m39gc3YpM&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=5
  - https://www.youtube.com/watch?v=GwwRkMo012Y&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=6
  - https://www.youtube.com/watch?v=taSJeALBVGk&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=7
  - https://www.youtube.com/watch?v=tldDbZ9MSoA&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=8
  - https://www.youtube.com/watch?v=gWYWRs9d_ZI&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=9
  - https://www.youtube.com/watch?v=P73Sa4dzvoc&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=10
  - https://www.youtube.com/watch?v=bRwz1J9hxEg&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=11
  - https://www.youtube.com/watch?v=ijz6rAu5Trw&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=12
  - https://www.youtube.com/watch?v=3FIomL6wFFM&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=13
  - https://www.youtube.com/watch?v=rH60985e4PM&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=14
  - https://www.youtube.com/watch?v=V-WDyYJqPnY&list=PLG1qdjD__qH6ULjW5iN8E45m5nkaCNbUu&index=15

  Están organizados en 4 módulos y 15 lecciones (una por vídeo), con 72 apartados, 185 tramos y 51 shorts. El temario completo está en [src/data/README.md](src/data/README.md).

  **De dónde sale el texto.** Ninguno de los 15 vídeos tenía subtítulos manuales, así que se usaron los automáticos de YouTube. El segmentador (Claude) los cortó en frases y corrigió los errores claros de reconocimiento con un glosario propio (por ejemplo, "dama y down" → "DAM y DAW"). No hizo falta un modelo de transcripción aparte. Para los vídeos de 480 se aprovecharían sus transcripciones (el 30 % del catálogo) o los subtítulos.

## 9. Coste

  **El número final se calcula al terminar el 30/11**, con los tokens medidos de cada agente. El de la preparación del catálogo ya está medido: unos 17,8 M de tokens para los 15 vídeos, casi todo lectura de caché ([tokens gastados](agents/segmentador.md#tokens-gastados)).

  ### Hipótesis
  - Volumen: 1.200 alumnos activos y 400 vídeos de 15 min de media.
  - Uso mensual por alumno: 20 mensajes al tutor digital y 4 tests de repaso.
  - El segmentador y el banco de preguntas se pagan **una vez por vídeo**, no por alumno.
  - Los tests de repaso no usan IA (salen del banco): 0 € por alumno.
  - El tutor es lo único que se paga por alumno y mes: mensajes × tokens por mensaje × precio de Claude Haiku 5.5.

  ### Cómo lo reduciríamos
  - Banco de preguntas pregenerado en vez de generar tests en tiempo real.
  - Pasar al tutor solo el texto de la lección actual y los últimos 4 mensajes.
  - Reutilizar con caché la parte fija de cada petición del tutor (instrucciones y texto de la lección).
  - Límite de mensajes al tutor por alumno y día.

## 10. Idea original

  **El ciclo de aprendizaje anclado al segundo exacto del vídeo.** Las cuatro funciones no van sueltas: son pasos de un mismo ciclo que se repite en cada lección.

  1. **Engancha:** los shorts muestran los momentos clave de la lección.
  2. **Profundiza:** desde un short se abre su trozo del vídeo completo, que está dividido en apartados con minuto.
  3. **Comprueba:** el test de la lección. Si se acierta antes de ver el vídeo, la lección se salta.
  4. **Refuerza:** cada fallo lleva al segundo exacto que lo explica, y en Repaso el alumno vuelve a sus fallos con tests nuevos o con el tutor, que también responde con enlaces al minuto. Después, vuelve al test.

  **Por qué funciona:** todo apunta a los mismos tramos del vídeo, que la IA prepara una sola vez. Así el ciclo se cierra solo, sin que un tutor tenga que decirle al alumno qué volver a ver, y sin crear contenido nuevo que pueda equivocarse. Para los tutores, en producción, saber qué tramos se fallan más les dice qué explicar mejor o qué vídeo rehacer.

## 11. Alcance para el 30/11

  **Entra, y funcionando en el móvil, la demo de punta a punta con las 8 pantallas:** Inicio, Cursos, Lección, Shorts, Test de la lección, Repaso (tests y tutor) y Perfil, con los 15 vídeos del curso de Java, el banco de preguntas y el tutor con Claude a través de nuestra API.

  **No entra, y por qué:**
  - **Login con usuario y contraseña:** se usa un identificador anónimo en el móvil; la cuenta real sería la de 480.
  - **Base de datos y sincronización con 480:** el progreso queda en el móvil; la integración es cambiar el almacén por la API de 480 (apartado 5).
  - **Edición o procesado de vídeo:** el cliente no quiere una plataforma de gestión de vídeo; los shorts son trozos del vídeo de YouTube.
  - **IA local:** inviable por hardware; el tutor usa Claude sin datos personales (apartado 6).
  - **Envío real de notificaciones y emisión de certificados:** aparecen en Perfil, pero sin servicio detrás.
