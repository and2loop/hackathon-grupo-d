# Decisiones

## 1. Stack tecnológico

  **Decidido:** app en **Expo (React Native)** con JavaScript, probada en el móvil con **Expo Go**. La lógica de cada pantalla va en `src/<pantalla>`, separada de la interfaz y con pruebas en Node (`node --test`). El catálogo es JSON empaquetado en la app, el progreso se guarda en el móvil con **AsyncStorage** y el tutor digital y las estadísticas pasan por una **API pequeña en Node**. No hay base de datos de alumnos: la única base de datos es un fichero **SQLite** dentro de esa API, con recuentos anónimos para el panel de tutores.

  **Alternativas:** una web responsive o PWA (el enunciado la permite), Flutter, apps nativas, una base de datos de alumnos en servidor (Postgres, Supabase) y, para las estadísticas, un fichero JSON.

  **Por qué esta:** el equipo ya sabe React; Expo Go abre la app en cualquier móvil con un QR, sin publicarla; `react-native-youtube-iframe` reproduce un vídeo entre dos segundos, que es justo lo que necesitan los shorts. La base de datos de alumnos se descartó porque el cliente pide el catálogo en ficheros, porque guardar el progreso en el móvil evita que salgan datos de menores y porque cuesta 0 €. Para el panel de tutores sí hacía falta un sitio común donde sumar: SQLite es un solo fichero, sin servidor aparte, viene con Node 22 (`node:sqlite`) y, a diferencia de un JSON, no pierde datos si llegan dos eventos a la vez. Como los servicios guardan a través de un almacén intercambiable, en producción se conectan a la API de 480 sin tocar las pantallas.

## 2. Modelo y proveedor de IA

  ### IA dentro del producto: Anthropic (Claude)

  | Tarea | Modelo | Cuándo se ejecuta |
  | --- | --- | --- |
  | Transcribir y categorizar los vídeos (segmentador) | Claude Opus 5.5 | Una vez por vídeo, fuera de la app |
  | Banco de preguntas | Claude Opus 5.5 | Una vez por lección, fuera de la app |
  | Tutor digital | Claude Haiku 5.5 | En tiempo real, a través de nuestra API |
  | Resumen semanal para los tutores | Claude Haiku 5.5 | Una vez por semana, con recuentos anónimos |

  **Alternativas:** Qwen3 8B en local para el tutor y los tests, WhisperX para transcribir y un modelo frontera con un editor de vídeo para cortar shorts.

  **Por qué esta:** la IA local necesitaba un servidor con GPU (unos 180 €/mes) y no cabía en la demo. WhisperX no hizo falta porque los 15 vídeos tienen subtítulos de YouTube. El editor de vídeo nos convertía en la plataforma de gestión de vídeo que el cliente no quiere. Para preparar el catálogo prima la calidad, porque se hace una sola vez: Opus. Para el tutor priman la velocidad en 4G y el coste por alumno: Haiku. Un solo proveedor simplifica el acuerdo de privacidad.

  ### Agentes con los que programamos

  | Herramienta | Modelo | Para qué | Quién |
  | --- | --- | --- | --- |
  | Codex Desktop | GPT-6.2 Astra | Planes de cada pantalla (`agents/*-instrucciones.md`) | Sebastián |
  | Codex Desktop | GPT-6.2 Sol | Servicios y pruebas de Cursos, Inicio, Lección y Perfil | Sebastián |
  | T3 Code | Claude Opus 5.5 | Pipeline del catálogo, banco de preguntas y documentación | Andrés |
  | — | GPT-6.1 Terra | Por confirmar quién lo usa y para qué | — |

## 3. Decisión de producto que más condiciona la solución

  **Decidido:** no tocar los vídeos de 480. La IA divide cada vídeo, una sola vez, en tramos de 30–90 s con un identificador fijo, y todo apunta a esos tramos: los shorts, las preguntas, los enlaces del tutor y el progreso del alumno.

  **Alternativas:** cortar los vídeos en clips mp4 con un editor; generar contenido nuevo con IA (resúmenes, vídeos sintéticos); o dejar el vídeo entero con un examen al final, como ahora.

  **Por qué esta:** es lo que permite el ciclo de la idea original (cada fallo lleva al segundo exacto que lo explica). No crea contenido que pueda equivocarse, no necesita almacenar ni procesar vídeo y se paga una vez por vídeo, no por alumno. Además, la IA trabaja sobre el contenido del curso y no sobre el alumno: lo único que sale del móvil son las preguntas al tutor digital, sin identificar, y recuentos anónimos por tramo. Y como todo apunta a tramos, esos recuentos dicen a los tutores exactamente qué trozo de vídeo falla.
