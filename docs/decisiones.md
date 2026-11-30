# Decisiones

## 1. Stack tecnológico

  **Decidido:** app en **Expo (React Native)** con JavaScript, probada en el móvil con **Expo Go**. La lógica de cada pantalla va en `src/<pantalla>`, separada de la interfaz y con pruebas en Node (`node --test`). El catálogo es JSON empaquetado en la app. Las cuentas, el progreso, el tutor digital y las estadísticas pasan por una **API pequeña en Node**, que guarda todo en un fichero **SQLite**: cuentas, progreso y, en una tabla aparte, recuentos anónimos para el panel de tutores.

  **Alternativas:** una web responsive o PWA (el enunciado la permite), Flutter, apps nativas, guardar el progreso solo en el móvil (AsyncStorage, nuestra primera versión), una base de datos con servidor propio (Postgres, Supabase) y ficheros JSON.

  **Por qué esta:** el equipo ya sabe React; Expo Go abre la app en cualquier móvil con un QR, sin publicarla; `react-native-youtube-iframe` reproduce un vídeo entre dos segundos, que es justo lo que necesitan los shorts. El catálogo sigue en ficheros porque es lo que pide el cliente y carga al instante. Al principio guardábamos el progreso solo en el móvil; lo cambiamos a SQLite para que el alumno tenga cuenta y vea su progreso en cualquier móvil, para que la demo arranque con alumnos de ejemplo y para que el panel de tutores tenga dónde sumar. La red no es un coste nuevo: los vídeos ya vienen de YouTube y el cliente acepta 4G. El cambio es pequeño porque los servicios guardan a través de un almacén intercambiable: solo se añade uno que habla con la API. SQLite es un solo fichero, sin servidor aparte, viene con Node 22 (`node:sqlite`) y, a diferencia de un JSON, no pierde datos si llegan dos escrituras a la vez. En producción, el almacén y el login apuntan a la API de 480.

## 2. Modelo y proveedor de IA

  ### IA dentro del producto

  | Tarea | Modelo | Cuándo se ejecuta |
  | --- | --- | --- |
  | Transcribir y categorizar los vídeos (segmentador) | Claude Opus 5.5 (hecho) | Una vez por vídeo, fuera de la app |
  | Banco de preguntas | Claude Opus 5.5 (hecho) | Una vez por lección, fuera de la app |
  | Tutor digital | **Por definir** | En tiempo real, a través de nuestra API |
  | Resumen semanal para los tutores | **Por definir** | Una vez por semana, con recuentos anónimos |

  **Preparación del catálogo (decidido y hecho):** Claude Opus 5.5. Se hace una sola vez y solo con el contenido del curso, nunca con datos de alumnos, así que prima la calidad.

  **Tutor digital y resumen semanal (por definir):** lo ideal es una **IA local**, en un servidor nuestro (por ejemplo, un modelo abierto como Qwen3 8B):
  - **Privacidad:** las preguntas de los alumnos, que pueden ser menores, no salen de nuestra infraestructura ni llegan a ningún proveedor externo.
  - **Coste:** es fijo (el servidor) y no crece con cada mensaje.

  **Para la demo no podemos montarla:** necesita un servidor con GPU (unos 180 €/mes) que no tenemos. El modelo que se use en la demo está por definir. Sea cual sea, recibe lo mismo: la pregunta, los 4 últimos mensajes y el texto de la lección, sin ningún dato del alumno.

  **Alternativas que se descartaron:**
  - WhisperX para transcribir: no hizo falta, porque los 15 vídeos tienen subtítulos de YouTube.
  - Un editor de vídeo para cortar shorts: nos convertía en la plataforma de gestión de vídeo que el cliente no quiere.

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

  **Por qué esta:** es lo que permite el ciclo de la idea original (cada fallo lleva al segundo exacto que lo explica). No crea contenido que pueda equivocarse, no necesita almacenar ni procesar vídeo y se paga una vez por vídeo, no por alumno. Además, la IA trabaja sobre el contenido del curso y no sobre el alumno: a la IA solo le llegan las preguntas al tutor digital, sin identificar al alumno, y recuentos anónimos por tramo. Y como todo apunta a tramos, esos recuentos dicen a los tutores exactamente qué trozo de vídeo falla.

## 4. Certificados y verificación por la empresa

  La ampliación de 480 usa un registro de certificados en la SQLite de la API. La emisión registra la edición del curso y se basa en las confirmaciones y los aprobados guardados en el servidor. El código y la clave pública que comparte el titular permiten verificar la firma Ed25519 y consultar la vigencia. El registro guarda la fecha de finalización aparte de la emisión y cifra la clave privada en SQLite. El verificador usa la sesión de Cuentas y comprueba los permisos en cada consulta.

  480 gestiona las altas, bajas, validación de identidades y correcciones con una herramienta interna. La empresa verifica solo mientras mantenga activo el vínculo con el empleado. El registro de certificados queda fuera de los recuentos anónimos y del tutor digital. El coste adicional de inferencia es de 0 € por alumno y mes. [Contrato y despliegue](../api/README.md#certificados-de-curso-y-verificación-empresarial)
