# API de Cuentas · 480 Academy

## Arrancar

Desde la raíz, con Node 22.15 o posterior. La API usa los módulos incluidos en Node.

```sh
node api/start.mjs
```

Por defecto escucha en `127.0.0.1:3000` y guarda los datos en `api/datos/academia.sqlite`. Para acceder desde un móvil en la misma red de demo, ejecuta `API_HOST=0.0.0.0 node api/start.mjs` y usa en la app la IP local del equipo que sirve la API. `API_PORT` y `API_DATABASE` permiten cambiar el puerto y el fichero. Para exponer la API fuera del equipo y de la red de demo, sirve las rutas bajo HTTPS.

`createApiServer(db, { modelo, modeloResumen }?)` recibe la conexión abierta con `abrirBaseDeDatos(ruta)` y devuelve un servidor de Node. Quien lo crea conserva la responsabilidad de cerrar la conexión. El arranque de la API carga el catálogo mediante `api/catalog-loader.mjs`. El cargador añade el atributo JSON que necesita Node para el import generado para Metro, y el `require` con el que el catálogo carga las transcripciones que usa el tutor digital.

`createApiServer(db, { modelo })` elige el modelo del tutor digital. Sin opciones usa el de demostración (`api/modelo-demo.js`): extractivo, responde con frases del catálogo y no necesita claves ni coste. Con `modelo: null` la ruta responde `503 MODEL_NOT_DEFINED`. Si arrancas `api/start.mjs` con `DEEPSEEK_API_KEY` (siempre fuera del repo; `scripts/demo.sh` también la lee de `~/.local/state/480-academy/deepseek.key` si existe), el tutor y el resumen usan `deepseek-chat` (`api/modelo-deepseek.js`) con respaldo automático al modelo local si falla la red o el saldo. El modelo real de producción sigue por definir (idealmente IA local con la misma interfaz: recibe `{ lesson, tramos, texto, question, messages }` sin ningún dato del alumno y devuelve `{ text, segmentIds }`). `modeloResumen` hace lo mismo con el resumen semanal.

## Rutas

Envía los cuerpos con `Content-Type: application/json`. Las rutas de progreso, perfil e intentos usan `Authorization: Bearer <token>`. Cada petición se aplica al alumno de ese token.

| Llamada | Recibe | Devuelve |
| --- | --- | --- |
| `POST /registro` | `{ usuario, contraseña, nombre }` | `201` y `{ token, studentId, nombre }` |
| `POST /login` | `{ usuario, contraseña }` | `200` y `{ token, studentId, nombre }` |
| `GET /progreso/:courseId` | Id del curso, p. ej. `java-desde-0` | `200` y `CourseProgress` o `null` si falta inscripción |
| `PUT /progreso/:courseId` | `{ completedLessonIds, resumeLessonId, positions }` | `200` y el progreso guardado. Cada marcador de `positions` admite `positionSeconds`, `videoId` y `segmentId` |
| `GET /perfil` | — | `200` y `ProfileSettings` o `null` si faltan ajustes guardados |
| `PUT /perfil` | `{ localDisplayName, notificationsEnabled }` | `200` y los ajustes guardados |
| `DELETE /perfil` | — | `200` y `true` si borró ajustes, o `false` si ya estaban vacíos |
| `POST /intentos` | `{ kind, lessonId, entry, answers: [{ questionId, chosen }] }` | `201` y el [intento corregido y finalizado](../docs/recursos.md#intentos-un-solo-formato) |
| `GET /intentos` | Filtro opcional `?lessonId=1.2` | `200` y la lista directa del alumno, o `[]`. Ordena por fecha descendente y, si coincide, devuelve primero el último guardado |
| `POST /tutor` | `{ question, lessonId, messages?: [{ role: 'user'\|'assistant', text }] }` | `200` y `{ answer, citations: [{ segmentId, seconds, label: 'Ver 03:12' }], usage: { used, limit, remaining } }`. [Contrato del tutor](../src/tutor/README.md) |
| `POST /eventos` | Lote anónimo de hasta 50 eventos `[{ tipo, lessonId, segmentId?, questionId? }]`. Admite `Idempotency-Key` con un UUID v4 por lote. | `200` y `{ guardados }` con el tamaño del lote confirmado |
| `GET /estadisticas` | Fecha inicial opcional `?desde=AAAA-MM-DD` en UTC. Acceso local. | `200` y `{ alumnosSimulados, tramosMasFallados, leccionesMasSaltadas }` |
| `GET /resumen` | Fecha inicial opcional `?desde=AAAA-MM-DD` en UTC. Acceso local. | `200` y `{ periodo, tramos, texto }` con los 3 tramos más fallados y el texto del modelo. Sin tramos con 5 fallos, `texto: null` |
| `GET /panel` | Acceso local | `200` y la página de los tutores |

`GET` y `PUT` de progreso y perfil devuelven `ETag`. Para actualizar a partir de un registro leído, envía su `ETag` en `If-Match`. Si otro cliente lo modificó durante la operación, la API devuelve `412` y el almacén HTTP vuelve a leer y aplicar el cambio, hasta tres escrituras. La función de cambio debe ser síncrona y carecer de efectos externos. El servidor también acepta un `PUT` directo sin `If-Match` para sustituir el registro completo.

**CORS (la app en el navegador).** Con `npx expo start --web` la app se sirve desde otro origen (por ejemplo, `localhost:8081`), y el navegador solo deja llamar a la API si esta lo permite. Las rutas del alumno (`/registro`, `/login`, `/progreso/…`, `/perfil`, `/intentos`, `/tutor` y `/eventos`) envían `Access-Control-Allow-Origin: *`, permiten `Authorization`, `Content-Type`, `If-Match` e `Idempotency-Key`, exponen `ETag` y responden `204` a `OPTIONS`. Las cabeceras van también en los errores. `*` es seguro porque la sesión va en un token `Bearer` y no en cookies. `/panel`, `/estadisticas` y `/resumen` **no** llevan CORS: siguen siendo solo locales, y así otra web abierta en el portátil no puede leer los recuentos. Expo Go no necesita CORS.

El usuario se guarda sin espacios exteriores, en minúsculas y en Unicode NFC. El nombre visible se guarda sin espacios exteriores. Los límites son 100 bytes para usuario, 160 para nombre y 256 para contraseña. Los espacios de la contraseña se conservan.

Un intento lleva al menos una respuesta. Cada id debe existir en el catálogo y aparecer una sola vez. `chosen` es el índice entero de la opción en el orden original, empezando en cero. Para `kind: 'lesson'`, envía el id de la lección, `entry: 'before_video'` o `'after_video'` y ocho respuestas, una variante de cada clave. La `1.1` se completa viendo el vídeo. Para `kind: 'review'`, envía `lessonId: null` y `entry: null`. Repaso admite preguntas de varias lecciones, variantes de las claves y preguntas exclusivas de repaso. El filtro de historial compara con el `lessonId` de la cabecera del intento.

El servidor asigna identidad, id, fecha ISO y corrección. Guarda el intento y suma un `fallo` por respuesta incorrecta en la misma transacción. El día del recuento se toma de la fecha UTC. Si dos respuestas fallan en un mismo tramo, su contador aumenta en dos. La app envía el intento una vez y deja el recuento de fallos a esta ruta.

El tutor exige `lessonId` de una lección del catálogo y una pregunta de 1 a 600 caracteres; `messages` admite como mucho los 4 últimos. Antes de llamar al modelo, la API borra emails, teléfonos y DNI de la pregunta y de los mensajes, y añade el texto de la lección. Al modelo no le llegan ni el `studentId` ni el nombre: la API los usa solo para contar mensajes por alumno y día en la tabla `tutor_mensajes` (20 al día; el 21.º responde `429`). El contador sube solo cuando el modelo responde, así que un fallo del modelo no gasta cuota. La conversación en sí no se guarda en la API: vive en el móvil ([src/tutor](../src/tutor/README.md)).

### Errores

La API devuelve `{ code, message }`. Los certificados incompletos incluyen las lecciones pendientes.

| Código | Cuándo ocurre |
| --- | --- |
| `INVALID_BODY` (400) | El cuerpo carece de un objeto JSON válido. |
| `INVALID_ACCOUNT` (400) | Faltan campos de la cuenta, están en blanco o exceden el límite. |
| `INVALID_PROGRESS` (400), `INVALID_PROFILE` (400) | El registro no cumple el formato de su ruta. |
| `INVALID_ATTEMPT` (400) | El tipo, la lección, la entrada o las claves del test son incoherentes. También se aplica a un test de lección sin sus ocho respuestas. |
| `INVALID_ATTEMPT_ANSWER` (400) | Una pregunta falta, se repite o tiene una opción inválida. También se aplica a un repaso sin respuestas. |
| `INVALID_TUTOR_QUESTION` (400) | La pregunta del tutor está vacía o pasa de 600 caracteres. |
| `INVALID_TUTOR_CONTEXT` (400) | Falta la lección, o los mensajes del tutor no son válidos o pasan de 4. |
| `INVALID_EVENTS` (400) | El cuerpo, un evento o el UUID del lote incumple el contrato de analítica. |
| `INVALID_DATE` (400) | La fecha inicial falta en un filtro enviado o es inválida. |
| `INVALID_CREDENTIALS` (401) | El usuario o la contraseña son incorrectos. |
| `UNAUTHORIZED` (401) | Falta un token vigente. |
| `PANEL_LOCAL_ONLY` (403) | La consulta de estadísticas, de resumen o del panel llega desde fuera del ordenador de la API. |
| `NOT_FOUND` (404), `COURSE_NOT_FOUND` (404) | Ruta o curso desconocido. |
| `LESSON_NOT_FOUND` (404) | El `lessonId` del tutor no existe en el catálogo. |
| `METHOD_NOT_ALLOWED` (405) | El método no está disponible para esa ruta. |
| `USER_EXISTS` (409) | Ya existe una cuenta con ese usuario. |
| `STALE_RECORD` (412) | El registro cambió desde la última lectura. |
| `BODY_TOO_LARGE` (413) | El cuerpo supera 64 KiB. |
| `TUTOR_LIMIT` (429) | El alumno llegó a sus 20 preguntas del día al tutor. |
| `INTERNAL_ERROR` (500) | La API no pudo completar la operación. |
| `MODEL_ERROR` (500) | El modelo del tutor o del resumen no ha podido responder, o ha devuelto un texto vacío o con otro formato. |
| `MODEL_NOT_DEFINED` (503) | La API se arrancó sin modelo para esa ruta (`modelo: null` o `modeloResumen: null`). |

## Conectar los almacenes a la sesión

Crea un transporte por sesión. Los almacenes verifican el resultado y conservan las firmas de Cursos y Perfil. El `studentId` que recibe el transporte se utiliza para comprobar la sesión activa en el dispositivo.

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { academyApiPrivacy } from '../src/almacenamiento/privacy.js';
import { createCoursesService, createHttpProgressStore } from '../src/cursos/index.js';
import { createHomeService } from '../src/inicio/index.js';
import { createLessonService } from '../src/leccion/index.js';
import { createHttpProfileStore, createProfileService } from '../src/perfil/index.js';
import { createTutorService } from '../src/tutor/index.js';
import { createAsyncStorageConversationStore } from '../src/tutor/storage.js';
import { createHttpAttempts, createTestService } from '../src/test/index.js';

export function montarServicios(baseUrl, sesion) {
  async function enviar(studentId, { method, path, body, headers }) {
    if (studentId !== sesion.studentId) throw new Error('La sesión ha cambiado.');
    const respuesta = await fetch(baseUrl + path, {
      method,
      headers: {
        ...headers,
        Authorization: `Bearer ${sesion.token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: respuesta.status,
      body: await respuesta.json(),
      etag: respuesta.headers.get('ETag'),
    };
  }

  const courses = createCoursesService(createHttpProgressStore(enviar));
  const lesson = createLessonService(courses);
  const attempts = createHttpAttempts(enviar);
  const identity = {
    privacy: academyApiPrivacy,
    async getIdentity(studentId) {
      if (studentId !== sesion.studentId) return null;
      return { studentId, displayName: sesion.nombre };
    },
  };

  return {
    courses,
    home: createHomeService(courses),
    lesson,
    test: createTestService({ lesson, attempts }),
    tutor: createTutorService({ store: createAsyncStorageConversationStore(AsyncStorage), send: enviar }),
    profile: createProfileService({
      courses, profileStore: createHttpProfileStore(enviar), identity, assessments: attempts,
      tutor,
    }),
  };
}
```

El almacén HTTP de Perfil devuelve `{ localDisplayName: null, notificationsEnabled: false }` cuando la API devuelve `null`. Usa `nombre` del registro o acceso como `displayName` de la sesión. El aviso de Privacidad describe el almacenamiento y los destinatarios de los proveedores conectados.

## Estadísticas y panel de tutores

`POST /eventos` recibe `repaso`, `leccion_saltada`, `tramo_visto`, `tramo_saltado` y `short_visto` sin token. Rechaza el lote completo si hay un evento inválido. La API pone el día UTC. Si llega una pregunta de repaso, la usa para resolver el tramo y descarta su id. La cabecera de reintento permite reconocer un lote ya guardado con un recibo que solo contiene su UUID aleatorio y su tamaño. [Cola de la app](../src/analitica/README.md)

Cada fila de `leccionesMasSaltadas` contiene `lessonId`, `lessonTitle`, `cuenta` y `simulado`. Las filas de `tramosMasFallados` incluyen también `segmentId`, `segmentTitle`, `startSeconds`, `minuto` y `videoUrl`. Ambas listas salen ordenadas por frecuencia. Se suman los días del periodo y se omiten los grupos cuyo total queda por debajo de cinco. El indicador `alumnosSimulados` es `1200` cuando algún resultado visible incluye la simulación y `null` en el resto de consultas.

Para preparar el panel, usa la misma base SQLite de las cuentas de demo. El primer comando carga una muestra de 1.200 alumnos simulados y se puede repetir sin duplicarla.

```sh
export API_DATABASE=/tmp/480-academy-demo.sqlite
node api/preparar-estadisticas-demo.mjs
API_HOST=0.0.0.0 node api/start.mjs
```

Abre [el panel local](http://127.0.0.1:3000/panel) en el ordenador donde corre la API. El móvil puede usar la IP local del equipo para enviar intentos. En la lección `3.2`, falla solo la primera pregunta y termina el test. El contador de «Qué es una estructura de control» (`00:21`) sube en la siguiente consulta del panel, que se hace cada dos segundos. Las filas que incluyen recuentos simulados llevan una marca visible.

## Resumen semanal para tutores

`GET /resumen` explica en pocas frases dónde se atascan más los alumnos (SPEC §4 historia 8 y §7). Reutiliza `createStatisticsService(db)`, así que comparte umbral de cinco eventos, orden por frecuencia y fecha UTC con `/estadisticas`.

```js
import { createSummaryService } from './resumen.js';

const resumen = createSummaryService({ statistics, modelo });
await resumen.generar('2026-11-24'); // → { periodo, tramos, texto }
```

| Llamada | Devuelve |
| --- | --- |
| `generar(desde?)` | `{ periodo: { desde, hasta }, tramos, texto }`. `tramos` son los 3 primeros con `segmentId`, `lessonTitle`, `segmentTitle`, `minuto`, `cuenta` y `resumen` (el resumen del tramo del catálogo). `texto` es `null` si no hay tramos con 5 fallos |

Sin `desde`, el periodo son los últimos 7 días en UTC. El texto se guarda en memoria por periodo y por recuento: el panel repite la consulta sin repetir llamadas al modelo, y un recuento nuevo genera un texto nuevo.

**Qué recibe el modelo.** Solo el periodo y, por tramo, `lessonTitle`, `segmentTitle`, `minuto`, `cuenta` y `resumen`. No llegan `studentId`, nombre, usuario, token ni identificadores de alumno (SPEC §7: «solo recuentos, nada de alumnos»). El modelo debe citar tramo y minuto y no inventar causas que no estén en el tramo.

**Cómo se comprueba.** Con el modelo de demo, que pega el `resumen` del tramo literal: `node --import ./tests/cursos/catalog-loader.mjs --test tests/resumen/resumen.test.mjs`. En el panel, abre [la sección de resumen](http://127.0.0.1:3000/panel) y comprueba que aparece el texto con su periodo al cargar y al cambiar de fecha. `createApiServer(db, { modeloResumen: null })` deja la ruta sin modelo (`503 MODEL_NOT_DEFINED`) y otro modelo con la misma firma sustituye al de demo cuando exista el real.

## Datos, privacidad y coste

SQLite guarda un identificador opaco por cuenta, el usuario y el nombre visible. La contraseña se deriva con `scrypt` y una sal aleatoria por cuenta. La sesión dura siete días y SQLite conserva la huella del token. Borrar los ajustes de Perfil elimina el nombre visible local y la preferencia de avisos. Conserva el nombre de la cuenta, el progreso y los intentos. El historial privado guarda ids de pregunta, índices elegidos y corrección. Los enunciados, opciones y explicaciones siguen en el catálogo. La tabla `recuentos` guarda solo `dia`, `lessonId`, `segmentId`, `tipo` y `cuenta`, y `tutor_mensajes` solo `student_id`, `dia` y `cuenta`: del chat no guarda el texto. Estas operaciones tienen un coste de inferencia de 0 €. El tutor digital y el resumen semanal también cuestan 0 € con sus modelos de demo; el modelo real está por definir (SPEC §7).

## Preparar las cuentas de demo

Ejecuta desde la raíz con las credenciales elegidas para la demo. Este ejemplo pide las contraseñas sin mostrarlas ni escribirlas en un fichero. Usa el mismo `API_DATABASE` en la preparación y el arranque. Si omites esa variable, ambos usan `api/datos/academia.sqlite`. Si eliges otro fichero, guárdalo fuera del repositorio.

```bash
export API_DATABASE=/tmp/480-academy-demo.sqlite
printf 'Usuario con avance: '
read -r DEMO_AVANCE_USER
printf 'Contraseña con avance: '
read -rs DEMO_AVANCE_PASSWORD
echo
printf 'Usuario nuevo: '
read -r DEMO_NUEVA_USER
printf 'Contraseña del usuario nuevo: '
read -rs DEMO_NUEVA_PASSWORD
echo
export DEMO_AVANCE_USER DEMO_AVANCE_PASSWORD DEMO_NUEVA_USER DEMO_NUEVA_PASSWORD
node api/preparar-demo.mjs
unset DEMO_AVANCE_USER DEMO_AVANCE_PASSWORD DEMO_NUEVA_USER DEMO_NUEVA_PASSWORD
node api/start.mjs
```

| Cuenta | Resultado esperado desde un cliente limpio |
| --- | --- |
| Con avance | 7 de 15 lecciones completadas. Inicio continúa la `3.2`, «Alternativas (SI)», en `01:36` (96 s). El historial trae un test previo al vídeo con 5/8 y un fallo en cada tramo `3.2.1-a`, `3.2.2-a` y `3.2.2-b`. |
| Nueva | `courses.listMyCourses` devuelve `{ active: [], completed: [] }`. `home.getHome` devuelve `continuation: null` y `GET /intentos` devuelve `[]`. |

Cada cuenta se prepara en una transacción. Si se interrumpe la preparación de una cuenta, vuelve a ejecutar el comando. Si el usuario elegido ya pertenece a otra cuenta, el comando informa del conflicto y conserva su registro. Elige un usuario disponible para la cuenta pendiente. Para comprobar la repetición, guarda otro segundo en la `3.2`, repite el comando con las mismas credenciales y reinicia la API. Entra desde una sesión nueva y comprueba el nuevo segundo, un único intento de demo y los tres fallos originales.

### Comprobaciones de Node y Expo Go

Ejecuta las dos suites de [AGENTS.md](../AGENTS.md#pruebas). Para aislar la red en Linux, antepón `unshare --user --map-root-user --net` a cada comando.

Las pruebas usan SQLite temporal. Cubren registro y acceso, progreso compartido tras reabrir SQLite, intentos de lección y repaso, fallos anónimos, reversión de escrituras y preparación de ambas cuentas. El arranque, el guardado del intento y el historial desde otra sesión también se comprobaron por HTTP local.

En la red de la demo, arranca con `API_HOST=0.0.0.0 node api/start.mjs` y apunta la app a la IP local del servidor. En el teléfono A, entra con la cuenta con avance, retoma desde Inicio y guarda otro segundo. En B, entra con la misma cuenta y comprueba el segundo y el historial de fallos. Prueba luego la cuenta nueva. Anota fecha, dispositivos y resultado sin datos de sesión. Pendiente en teléfonos con la integración de interfaz. [Plan de Cuentas](../agents/cuentas-instrucciones.md)

## Certificados de curso y verificación empresarial

La edición 1 de Java exige inscripción, confirmación de las 15 lecciones y un aprobado guardado por la API en cada uno de los 14 tests del catálogo. Cada test exige ocho respuestas evaluadas y un mínimo de seis aciertos. Cuenta un aprobado antes o después del vídeo aunque haya un suspenso posterior. La lección 1.1 se acredita con la confirmación del vídeo. Se aplica la misma regla a cursos terminados antes de publicar la función.

La edición identifica los requisitos de emisión. Al cambiar el temario o la regla, asigna una edición nueva en `api/certificados.js` y registra sus requisitos junto al cambio. Las lecciones con requisitos incompatibles necesitan una identidad de lección nueva para que los intentos históricos sigan correspondiendo a su temario. Las fichas emitidas conservan nombre y apellidos, título, emisor, fecha de finalización, fecha de emisión y edición. La API registra la primera finalización al guardar el progreso o un aprobado en cuanto ambos cumplen los requisitos. Una finalización histórica sin constancia de fecha se devuelve con `completedAt: null`. La fecha de emisión se mantiene separada. La migración de SQLite es aditiva y se aplica al abrir la base.

| Ruta | Acceso y resultado |
| --- | --- |
| `GET /certificados` | Sesión del alumno. Lista de `{ id, title, issuedAt }` del titular, incluidos sus certificados revocados. |
| `GET /certificados/:id` | Sesión del alumno. Detalle propio con `id, courseId, edition, issuer, holderName, title, completedAt, issuedAt, code, publicKey, status`. Un ID ajeno devuelve `404 CERTIFICATE_NOT_AVAILABLE`. |
| `POST /certificados` con `{ courseId }` | Sesión del alumno. `201` para una emisión y `200` con la ficha existente al repetir, incluso si está revocada. Tras una sustitución devuelve la ficha más reciente de la edición. `409 COURSE_INCOMPLETE` añade `enrolled` y `pendingLessons`, con `id, title, reason` por lección. |
| `GET /empresa/verificar` | Abre el formulario en el navegador. Si se envía un Bearer, se comprueba el permiso de esa cuenta. |
| `POST /empresa/sesion` con `{ usuario, contraseña }` | Entra con Cuentas y devuelve `{ token }` a una cuenta con permiso empresarial activo. |
| `POST /empresa/verificaciones` con `{ codigo }` | Permiso y vínculo activos. `codigo` lleva el identificador y la clave pública separados por un punto. Tras validar la firma, devuelve `issuer, holderName, title, completedAt, issuedAt, status`. |

Una sesión ausente o caducada devuelve `401`. Una cuenta sin permiso recibe `403 COMPANY_ACCESS_REQUIRED`. Los códigos desconocidos, de otra empresa, de un empleado desvinculado o con una firma inválida reciben `404 CERTIFICATE_NOT_AVAILABLE` y el mismo texto «Certificado no disponible». Las consultas se limitan a 30 por minuto y cuenta, y los inicios de sesión empresariales a 30 por minuto y dirección de conexión, por proceso. El exceso devuelve `429 COMPANY_RATE_LIMIT` con `Retry-After`.

### Firma y custodia de las claves

Cada certificado lleva una firma Ed25519 sobre el ID, el curso, su edición, el emisor, el nombre completo, el título, ambas fechas y el código. La API de 480 guarda la clave privada cifrada con AES-256-GCM en SQLite, junto con la firma y la huella SHA-256 de la clave pública. El titular recibe la clave pública en su detalle privado y decide cuándo compartirla con el administrador como parte del código. El verificador contrasta la huella y la firma con los datos registrados y consulta la vigencia en línea. La respuesta empresarial solo contiene la ficha verificable.

Configura `CERTIFICADOS_CLAVE_CIFRADO` en la API y en la herramienta cuando vaya a sustituir certificados. Es un secreto de 32 bytes en hexadecimal. Genéralo una vez por entorno con `openssl rand -hex 32` y consérvalo en el gestor de secretos de 480 para que las credenciales se puedan recuperar tras reiniciar. Mantén ese secreto fuera de la base de datos, del repositorio y de la app. Sin él, la API devuelve `503 CERTIFICATE_SIGNING_UNAVAILABLE` al emitir o recuperar la clave pública. Un certificado anterior a la firma conserva el ID, los datos y la vigencia al abrirlo desde Perfil. Vuelve a compartir su código completo para verificarlo.

### Herramienta interna de 480

Ejecuta estos comandos desde la raíz, con el mismo `API_DATABASE` que usa la API y acceso restringido al fichero. Valida con el listado de personal de la empresa la cuenta concreta y el nombre acreditado antes de dar de alta a un empleado. La coincidencia de nombres por sí sola es insuficiente. Las cuentas de administradores se crean con Cuentas y reciben el permiso por separado.

```bash
node api/gestionar-certificados.mjs crear-empresa empresa-demo 'Empresa de prueba'
node api/gestionar-certificados.mjs alta-administrador admin-demo empresa-demo
node api/gestionar-certificados.mjs alta-empleado empleado-demo empresa-demo 'Nombre validado'
node api/gestionar-certificados.mjs acreditar-nombre empleado-demo 'Nombre y apellidos acreditados'
node api/gestionar-certificados.mjs listar empleado-demo
node api/gestionar-certificados.mjs revocar ID_CERTIFICADO
node api/gestionar-certificados.mjs sustituir ID_CERTIFICADO 'Nombre acreditado corregido'
node api/gestionar-certificados.mjs baja-empleado empleado-demo empresa-demo
node api/gestionar-certificados.mjs baja-administrador admin-demo empresa-demo
```

Si la cuenta carece de nombre completo, la emisión devuelve `400 CERTIFICATE_NAME_REQUIRED`. Tras validar la identidad, `acreditar-nombre` actualiza la cuenta para futuras emisiones. Si la ficha ya existe y hay que corregir su nombre, la sustitución revoca la credencial anterior y enlaza una nueva con otro código y par de claves en una transacción. Conserva la fecha de finalización. Mientras el vínculo laboral siga activo, el código anterior sigue devolviendo «Revocado». La baja del empleado retira el acceso de esa empresa y el registro sigue disponible para el titular. Usa una sesión de operación con historial restringido cuando introduzcas nombres reales.

### Despliegue y recorrido

Acuerda con 480 quién valida las identidades, el plazo de conservación y el dominio oficial. Sirve las rutas `/empresa/*` por HTTPS en ese dominio, con el proxy apuntando a la API. Mantén `/panel`, `/estadisticas` y `/resumen` fuera de la publicación. Configura los registros del proxy para omitir cuerpos, cabeceras de autorización y parámetros de consulta en las rutas de certificados y del verificador. Usa la IP de conexión de la API al estimar la cuota de inicio de sesión. Un proxy que concentra todo el tráfico comparte ese límite.

La ficha y la consulta llevan `Cache-Control: no-store`. El formulario envía el código en el cuerpo y conserva el token solo en la memoria de la página. Verificar certificados queda fuera de analítica y del tutor digital. Coste de inferencia de 0 €.

1. En Expo Go, entra con una cuenta de prueba que tenga pendiente la última lección. Aprueba el test y abre **Perfil → Certificados → Obtener certificado**. Comparte el código, vuelve a entrar y comprueba fecha y código.
2. En otro dispositivo, abre `/empresa/verificar` en el dominio de 480 e inicia sesión como administrador de la empresa vinculada. Comprueba «Firma verificada» y coteja emisor, nombre y apellidos, curso y fecha de finalización. Repite con una copia donde se haya alterado el titular y con una clave pública cambiada.
3. Prueba un código ajeno, revócalo desde la herramienta de 480 y verifica de nuevo con el administrador autorizado. Retira el vínculo y el permiso con la sesión abierta. Simula pérdida de conexión y reintenta. Cambia de cuenta en la app y comprueba que la ficha anterior ya no se puede abrir.

Ejecuta las dos suites de [AGENTS.md](../AGENTS.md#pruebas) y adjunta el resultado de este recorrido al PR.
