# AGENTS.md · Guía para agentes de IA y personas

Este fichero lo lee cualquier agente que trabaje en el repo (Codex, Claude Code, Gemini…) y cualquier compañero.
Sirve para que todos trabajemos igual. Si algo de aquí choca con lo que te piden, pregunta antes de seguir.

**Modo ejecutor.** Haz el trabajo, en una rama y con un diff que se pueda revisar.

## El proyecto en 5 líneas

- Hackatón de Learn by dō para el cliente **480 Academy** (equipo D). La sesión 2 es el **lunes 30/11, de 10:00 a 14:00**, y acaba con una demo de 5 min en un móvil.
- Es una app móvil para aprender con el catálogo de vídeos que ya tienen. Como muestra usamos 15 vídeos de un curso de Java de YouTube.
- La idea: un **ciclo de aprendizaje anclado al segundo exacto del vídeo**. Shorts → vídeo → test → cada fallo lleva al trozo que lo explica → repaso o tutor ([SPEC §10](SPEC.md#10-idea-original)).
- Stack: **Expo (React Native) + JavaScript**, catálogo en JSON dentro de la app y una API pequeña en Node con **SQLite** para las cuentas, el progreso, el tutor digital y las estadísticas ([decisiones](docs/decisiones.md)).
- IA: **Claude Opus 5.5** preparó el catálogo una vez (tramos, shorts, preguntas). El **tutor digital** y el **resumen semanal** para los tutores usan un modelo **por definir**: lo ideal es una IA local, pero para la demo no podemos montarla.

## Lee esto antes de tocar nada

| Para… | Lee |
| --- | --- |
| Qué pide el cliente y cómo evalúan | [docs/enunciado/README.md](docs/enunciado/README.md) |
| Qué construimos y por qué | [SPEC.md](SPEC.md) y [docs/decisiones.md](docs/decisiones.md) |
| Cómo es cada pantalla | [docs/mockups/README.md](docs/mockups/README.md) (Agrupado · 480 original · `22331131`) |
| Qué funciones y helpers existen ya | **[docs/recursos.md](docs/recursos.md)** |
| Cómo es el catálogo (tramos, shorts, preguntas) | [src/data/README.md](src/data/README.md) |
| Roles, ramas y cuándo algo está terminado | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Qué se ha hecho y qué problemas hubo | [BITACORA.md](BITACORA.md) |

**No vuelvas a analizar el código para saber qué hay:** mira primero [docs/recursos.md](docs/recursos.md) y el README del módulo.

## Mapa del repo

```
AGENTS.md            esta guía (CLAUDE.md solo la importa)
SPEC.md              paquete de diseño (11 apartados)
BITACORA.md          una entrada por sesión o por rama
CONTRIBUTING.md      roles, ramas, PR y "terminado"
docs/
  decisiones.md      stack, IA y decisión de producto
  recursos.md        índice de funciones y helpers de cada módulo
  enunciado/         enunciado del reto y paquete de diseño (PDF, fotos y texto)
  mockups/           HTML de las pantallas y qué pide cada una
  img/               fotos de la sesión 1 (flujo, arquitectura, acuerdos)
agents/              instrucciones y fichas de cada agente de IA usado
scripts/demo.sh      arranque de la demo: base fuera del repo, cuentas, panel y API (guion en docs/demo.md)
api/                 servidor Node con SQLite: cuentas, progreso, intentos, tutor digital, eventos, estadísticas, resumen y panel
app/                 app móvil en Expo (React Native + Expo Router): 8 pantallas, barra inferior y componentes comunes
src/
  data/              catálogo generado: manifest.json, transcripts/, catalog.js  (NO editar a mano)
  almacenamiento/    almacenes HTTP que hablan con nuestra API
  certificados/      emisión y detalle en Perfil
  cursos/            inscripción, progreso y reanudación (la base de todo)
  inicio/            pantalla Inicio
  leccion/           pantalla Lección
  test/              test de la lección (8 preguntas) e intentos
  shorts/            feed de shorts
  repaso/            test de repaso (los fallos primero)
  tutor/             tutor digital: chat guardado en el móvil
  perfil/            pantalla Perfil y privacidad
  analitica/         cola de eventos anónimos que se envían a la API
tests/<módulo>/      pruebas de Node, una carpeta por módulo
```

## Reglas del cliente que no se negocian

1. **Móvil primero:** se usa con una mano y carga bien en 4G. La demo es en un teléfono con Expo Go.
2. **Todo en español:** textos de la app, documentos y commits.
3. **Privacidad (hay menores, RGPD):**
   - a la IA nunca le llegan el nombre, el usuario ni el `studentId`;
   - las cuentas piden lo mínimo (usuario, contraseña cifrada y nombre visible; sin email);
   - los recuentos del panel van en una tabla aparte, sin `studentId`, dispositivo ni hora exacta.
4. **Catálogo dado por cargado:** en ficheros de configuración (`src/data`). Ni panel de administración ni subida, corte o procesado de vídeo.
5. **La IA es una pieza central, y se justifica:** qué modelo, para qué y cuánto cuesta por alumno y mes.

## Cómo trabajamos

1. **Rama por pantalla, creada desde `main` actualizado.** Ramas existentes: `Cuentas`, `Test-de-la-lección`, `Shorts`, `Repaso-tests`, `Repaso-tutor`, `Estadisticas`, `Resumen-semanal` y `User-interface`. **Los cambios que son solo de documentación van en la rama `Docs`:** no crees una rama nueva para cada uno. Antes de empezar, ponla al día con `main`. **`Cuentas` crea la carpeta `api/`:** `Repaso-tutor` y `Estadisticas` añaden sus rutas encima, así que se fusiona primero. `Resumen-semanal` parte de `Estadisticas`, porque reutiliza sus recuentos. Si tu trabajo depende de otra rama sin fusionar, crea la tuya desde ella y fusionad en orden.
2. **Primero la lógica, la interfaz al final.** Cada pantalla tiene un servicio en `src/<pantalla>` con:
   - pruebas en `tests/<pantalla>`;
   - un README que sea el **contrato**: qué llamará la pantalla y qué devuelve.

   La interfaz se hace en `User-interface`, cuando la lógica está lista.
3. **Plan del agente en `agents/`.** Antes de programar, guarda el plan o las instrucciones en `agents/<pantalla>-instrucciones.md`. Si el agente genera datos (como el catálogo), añade una ficha `agents/<agente>.md` con:
   - la tabla Agente | Qué hace | Modelo | Entrada | Salida | Límites;
   - los tokens gastados.
4. **PR a `main`** revisado por otra persona. Nadie sube directamente a `main`.
5. **Al terminar:**
   - actualiza [docs/recursos.md](docs/recursos.md) si añades o cambias funciones;
   - escribe una entrada en la bitácora.

## Convenciones de código

Salen de lo que ya hay en `src/`. Síguelas para que todo encaje.

- **JavaScript con módulos ES y JSDoc** para los tipos (`@typedef`, `@param`, `@returns`). No hay TypeScript.
- **Servicios con `create…Service(dependencias)`.** Reciben lo que necesitan (otro servicio, un almacén) en vez de importarlo. Ejemplo: `createLessonService(courses)`.
- **Una sola instancia de Cursos**, compartida por Inicio, Lección y Perfil (ver [recursos](docs/recursos.md#montar-los-servicios)).
- **Almacenes intercambiables** con `read` y `update`, como `createAsyncStorageProgressStore(AsyncStorage)`. En las pruebas se usa uno en ficheros; en la app, uno que llama a nuestra API; en producción, uno que llame a la de 480. `update` recibe una **función** de cambio: el almacén HTTP lee, aplica la función en el móvil y envía el resultado.
- **Errores con código:** cada módulo tiene su clase (`CoursesError`, `LessonError`, `ProfileError`) con `code` en MAYÚSCULAS (`NOT_ENROLLED`, `STORAGE_ERROR`…). Documenta los códigos en el README del módulo.
- **Todas las operaciones son `async` y reciben primero el `studentId`.**
- **El catálogo se importa siempre desde `src/data/catalog.js`**, nunca el JSON directamente.
  - **Ids estables:** lección `"1.2"`, tramo `"1.2.1-a"`, short `"1.2.1-a-s"`.
  - **Tiempos** en segundos; para mostrarlos, `secondsToMMSS`.
- **Las preguntas apuntan a un tramo (`segmentId`)**, nunca a un segundo suelto. Comprueba que el tramo existe con `findSegment`.
- **Nada de red dentro de los servicios.** Lo que habla con nuestra API (almacenes HTTP, tutor digital, analítica) recibe la función de envío desde fuera, para poder probarlo sin red. Si el modelo de IA es un servicio externo, su clave vive solo en la API, nunca en la app.

## Pruebas

```bash
# 1. La suite general (sin transcripciones). Si añades una carpeta de pruebas, añádela aquí:
node --import ./tests/cursos/catalog-loader.mjs --test tests/{analitica,certificados,cuentas,cursos,data,inicio,leccion,perfil,repaso,resumen,shorts,test}/*.test.mjs
# 2. El tutor (carga transcripciones, así que usa el cargador de la API):
node --import ./tests/tutor/catalog-loader.mjs --test tests/tutor/*.test.mjs
```

- **Ojo:** no lances el tutor con el cargador de Cursos (`tests/*/*.test.mjs` lo incluye). Sus pruebas darán 7 fallos, y no es un error: necesitan las transcripciones, que ese cargador prohíbe. Lanza siempre los dos comandos.

- Son pruebas de Node (`node:test`). La suite general incluye las pruebas de Certificados y el tutor usa su propia suite.
- El cargador `catalog-loader.mjs` hace dos cosas:
  - deja a Node importar `manifest.json` como lo hace Metro;
  - **prohíbe cargar transcripciones**.

  Si tu módulo las necesita, usa tu propio cargador. El tutor usa `tests/tutor/catalog-loader.mjs`, que importa el de la API (`api/catalog-loader.mjs`): además da a `require` el significado de Metro, porque el catálogo carga las transcripciones con `require` y Node no lo trae en un módulo ES. Así las pruebas cargan el catálogo igual que el servidor de verdad. El banco de preguntas no las necesita: va en `manifest.json`.
- Las pruebas no deben depender de la red. Para comprobarlo, en Linux: `unshare --user --map-root-user --net <comando>`.
- No digas que algo está "hecho" sin haber pasado las pruebas y, si toca pantalla, sin probarlo en el móvil.

## Commits, PR y bitácora

Hasta ahora cada uno escribía a su manera; desde aquí, así:

- **Commit:** `Área: verbo en infinitivo y qué`, en español. Ejemplos: `Lección: implementar la ficha y su contrato`, `Catalogo: añadir el banco de preguntas`, `Docs: …`.
- **Título del PR:** `Área · resumen` (por ejemplo, `Test · Banco de preguntas y servicio del test`). Cuerpo con tres apartados:
  - `## Qué cambia`: lista corta;
  - `## Cómo se ha comprobado`: comandos y resultados;
  - `## Pendiente`: lo que falta o no se probó, como Expo Go.
- **Bitácora:** una entrada `## Área · DD/MM/AAAA` con 3–5 viñetas:
  - qué se hizo y quién;
  - con qué herramienta y modelo (es un entregable);
  - cómo se comprobó;
  - tokens o coste si aplica.

  Después, `### Problemas`, cada uno con su **Resolución**. Frases cortas: la lee el cliente.

## Cómo escribir la documentación

- En español claro, con frases cortas y sin jerga. Si usas un término propio, explícalo la primera vez.
- Glosario del proyecto:
  - **lección**: un vídeo;
  - **apartado**: parte del temario dentro del vídeo;
  - **tramo**: trozo de 30–90 s, destino de las preguntas;
  - **short**: momento clave dentro de un tramo;
  - **banco**: las preguntas de una lección;
  - **marcador**: dónde se quedó el alumno;
  - **tutor**: una de las 6 personas de 480 que acompañan a los alumnos;
  - **tutor digital**: el chat con IA que usa el alumno;
  - **evento**: algo que se cuenta de forma anónima (`fallo`, `repaso`, `leccion_saltada`…).
- El README de cada módulo sigue este orden:
  1. cómo crear el servicio;
  2. tabla `Llamada | Devuelve`;
  3. tabla `Código | Cuándo ocurre`;
  4. datos, privacidad y coste;
  5. cómo comprobarlo.

## Estado a 30/11 y qué falta

Toda la lógica y las 8 pantallas de la app Expo están en `main`, con 96 pruebas en la suite general y 18 en la del tutor. **Lo que falta es pulir la interfaz según los mockups y ensayar la demo en el móvil.**

| Pieza | Estado | PR |
| --- | --- | --- |
| Catálogo (15 vídeos, 185 tramos, 51 shorts) y banco de preguntas (14 lecciones, test fijo de 8 claves × 3 variantes; [ficha](agents/banco-preguntas.md)) | Hecho | #8, #9, #24 |
| Cursos, Inicio, Lección y Perfil (servicios) | Hecho | #10, #13, #14 |
| Cuentas y progreso: `api/` con SQLite, registro y login, almacenes HTTP, intentos y cuentas de demo | Hecho | #26 |
| Test de la lección (servicio, intentos, recorrido con SQLite y pantalla) | Hecho; falta probar en Expo Go | #24, #28, #39 |
| Shorts (servicio y feed vertical) | Hecho; falta probar en Expo Go | #27, #37 |
| Repaso: tests (generador con fallos primero, historial y pantalla) | Hecho; falta probar en Expo Go | #31, #38 |
| Repaso: tutor digital (`POST /tutor`, modelo de demo extractivo, límite diario, chat y borrado desde Perfil) | Hecho; falta probar en Expo Go. Modelo real por definir | #30, #38 |
| Estadísticas: `src/analitica`, `POST /eventos`, `GET /estadisticas` y panel de tutores | Hecho | #29 |
| Resumen semanal: `GET /resumen` con los 3 tramos más fallados en el panel | Hecho. Modelo real por definir | #32 |
| Interfaz Expo (base, 8 pantallas, barra inferior, CORS en API y vídeo en web) | Hecho; falta probar en Expo Go | #34, #35, #37, #38, #39, #40 |
| Demo y presentación (`scripts/demo.sh`, `docs/demo.md` y 3 diapositivas) | Hecho; falta ensayar en el móvil | #36 |

Cada pieza nueva tiene que encajar con lo que ya hay. El índice de módulos y componentes está en [docs/recursos.md](docs/recursos.md).

## No hagas esto

- Subir a `main` sin PR, ni tocar la rama de otro compañero sin avisar.
- Editar `src/data/manifest.json` o `catalog.js` a mano: se regeneran con el pipeline del catálogo.
- Mandar a una IA el nombre, el usuario o el `studentId` del alumno.
- Guardar contraseñas sin cifrar, o pedir más datos que usuario, contraseña y nombre visible.
- Meter claves o secretos en el repo o en la app (`.env`, claves de API).
- Instalar cosas globales (`npm -g`, `pip install`): las dependencias van en el proyecto.
- Procesar vídeo o montar otra base de datos: la única es SQLite dentro de la API ([decisiones](docs/decisiones.md)). Los recuentos anónimos nunca se cruzan con las cuentas.

## Errores aprendidos

Si te equivocas en algo que otro agente podría repetir, añádelo aquí.

- **Node no importa `manifest.json` sin el atributo de tipo** (Metro sí). Usa `tests/cursos/catalog-loader.mjs`; no cambies el import de `catalog.js`.
- **Los subtítulos automáticos de YouTube no traen puntuación y tienen errores** ("dama y down" por "DAM y DAW"). El catálogo ya los corrige con un glosario; no uses el texto de YouTube en bruto.
- **El mockup de Shorts pinta código, pero el catálogo no lo tiene.** Usa `title` y `reason` del short.
- **Los layouts de los mockups se eligen con 8 dígitos.** El bueno es `22331131`; hubo confusión con `23311131`.
- **Las ramas `Lección` y `Test-de-la-lección` llevan tilde:** en la terminal, ponlas entre comillas (`git switch "Lección"`).
- **Si apilas ramas (Cursos → Inicio → Lección → Perfil), abre un PR por rama y fusiona en orden.** Si no, el trabajo se queda fuera de `main`.
- **Con banco de preguntas, una lección solo se completa con `test_passed`.** `video_finished` lo rechaza (`INVALID_CONFIRMATION`); solo vale en la 1.1, que no tiene test. En las pruebas, usa el helper `confirmation(lessonId)`.
- **El catálogo carga las transcripciones con `require`** (Metro lo tiene, Node no lo trae en un módulo ES): `loadTranscript` falla con `require is not defined` si usas el cargador de Cursos. El de la API (`api/catalog-loader.mjs`) inyecta `createRequire`; impórtalo si tu módulo necesita transcripciones, como hace `tests/tutor`. Antes solo lo tenía el cargador de las pruebas, y por eso `POST /tutor` respondía 500 con la API real aunque las pruebas pasaban.
- **Las stopwords con tilde no valen si ya normalizas el texto.** El primer modelo de demo tenía `qué` y `cómo` en su lista, pero como quitaba los acentos antes de comparar, esas palabras puntúaban y el tutor citaba tramos para preguntas fuera de tema. Guarda las listas en la misma forma que vayas a comparar.
- **El test de la lección no es el banco entero:** son 8 preguntas, una variante de cada clave (`getTestSlots`). No muestres las 24–30 ni uses `questions.length` como número de preguntas del test.
- **Para parar tu API, usa su PID, nunca `pkill -f api/start.mjs`:** mata las API de todos los hilos que estén corriendo en paralelo.
- **`CI=1 npx expo start` no recarga los cambios:** Metro desactiva la vigilancia de ficheros y sigue sirviendo el código antiguo. Arranca Expo sin `CI=1`.
- **La API necesita CORS para la app en el navegador (`npx expo start --web`), pero Expo Go no.** Las rutas del alumno llevan cabeceras CORS y respuesta a `OPTIONS`; `/panel`, `/estadisticas` y `/resumen` no, para seguir siendo solo locales.
- **En Expo Router 58 (`Tabs`), un `tabBar` personalizado recibe `emitter` y `navigateToTab`, no `navigation`.** Usar `navigation.emit` / `navigation.navigate` deja la barra inferior sin respuesta al pulsar.
- **En `react-native-svg` para web, evita `accessibilityElementsHidden`, `importantForAccessibility` y `rotation`/`origin` en `<Circle>`.** Pasan al DOM con aviso en React; usa `aria-hidden` en web y `style={{ transform: [{ rotate: '-90deg' }] }}` en `<Svg>`.
- **En Android (Expo 58, de borde a borde) la ventana no se encoge con el teclado.** Con `KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}`, el teclado tapa el chat. Usa `behavior="padding"` también en Android; en web, `undefined`.
- **En Android, el texto centrado dentro de un círculo baja unos píxeles** por el relleno de la fuente, y crece con el tamaño de letra del sistema. Usa `includeFontPadding: false`, `allowFontScaling={false}` y un `lineHeight` fijo (ver `AnilloAvance.js`).
- **Al ir a Entrar con un `<Redirect>`, Expo Router vuelve a montar el layout raíz** y el `SesionProvider` pierde su `useState`. Lo que deba llegar a Entrar (como «Tu sesión ha caducado») se guarda también fuera de React (`avisoPendiente` en `sesion.js`).
- **«No se ha podido acceder al progreso guardado» casi siempre es la API apagada**, no un progreso perdido. Antes de depurar, mira si algo escucha en el 3000 (`ss -ltn | grep 3000`) y arranca `scripts/demo.sh`.
- **React Native 0.88 ya no trae `StyleSheet.absoluteFillObject`.** En el móvil vale `undefined` y el `...` no añade nada (en web sigue existiendo, así que allí no se nota). Usa `...StyleSheet.absoluteFill`.
- **Prueba el reproductor en un móvil, no solo en web.** En Android: solo arranca con un toque real dentro del reproductor; `react-native-youtube-iframe` 2.4.1 no consigue pausar ni cambiar el volumen sin el puente de `VideoYouTube.js`; y los vídeos de YouTube traen anuncios que hay que dejar saltar.
- **Para probar en el móvil de Andrés por USB:** `adb reverse tcp:<puerto> tcp:<puerto>` (Metro y API), `adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:<puerto>`, `adb shell input tap X Y` y `adb exec-out screencap -p > captura.png`. `uiautomator dump` falla mientras se reproduce un vídeo.

