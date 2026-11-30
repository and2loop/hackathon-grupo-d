# Integración de Test · 480 Academy

Crea el servicio con la instancia de Lección que ya usa la app. Comparte el mismo adaptador de intentos con Perfil.

```js
import { createHttpAttempts, createTestService } from './src/test/index.js';
import { createProfileService } from './src/perfil/index.js';

const attempts = createHttpAttempts(enviar);
const lessonTest = createTestService({ lesson, attempts });
const profile = createProfileService({ courses, profileStore, assessments: attempts });
```

`enviar(studentId, { method, path, body? })` es el mismo transporte de sesión que usan los almacenes HTTP de Cursos y Perfil. Comprueba el alumno activo, añade el token en `Authorization` y devuelve `{ status, body, etag }`, también cuando la API responde con un error. El adaptador de intentos devuelve `body` en las respuestas 2xx y lanza un error en los demás estados. Conserva el código y el mensaje de la API cuando están presentes.

## Operaciones

| Llamada | Devuelve |
| --- | --- |
| `startAttempt(studentId, ids, entry)` | `{ target, questions }` con ocho preguntas en orden de clave. Cada tarjeta contiene `id`, `prompt` y `options` ya barajadas. Devuelve `null` en la `1.1`. `ids` contiene `courseId` y `lessonId`. `entry` admite `before_video` y `after_video`. |
| `answerQuestion(studentId, session, questionId, optionIndex)` | Corrección de la respuesta, índice visual correcto, explicación y `reviewLabel` para el botón «Ver MM:SS» cuando falla. `optionIndex` empieza en cero. |
| `reviewQuestion(studentId, session, questionId)` | Destino de Lección en el segundo inicial del tramo de una pregunta fallada. Pásalo a `lesson.loadLesson`. |
| `getAttempt(studentId, session)` | Las mismas tarjetas y las respuestas corregidas hasta ese momento. Al volver del vídeo, llama con el objeto `session` original que devolvió `startAttempt`. |
| `submitAttempt(studentId, session)` | `{ attempt, passed, progress }`. Guarda las ocho respuestas, aprueba con seis aciertos y devuelve `progress.nextTarget` al aprobar. `progress` es `null` al suspender. |
| `attempts.listAttempts(studentId)` | La lista de intentos de `GET /intentos` que consume Perfil. |
| `attempts.saveAttempt(studentId, body)` | El intento finalizado de `POST /intentos`. |

Mantén la sesión en memoria mientras el alumno abre el vídeo y vuelve a Test. Para un intento nuevo, vuelve a llamar a `startAttempt`. Si se puede leer el historial, el servicio evita la variante de cada clave del último intento finalizado de la lección.

## Errores

| Código | Cuándo ocurre |
| --- | --- |
| `TEST_NOT_FOUND` | La sesión no está disponible para el alumno. |
| `INVALID_ANSWER` | La pregunta o el índice visual no pertenecen al intento. |
| `ANSWER_ALREADY_REVIEWED` | Se intenta cambiar una respuesta cuya corrección ya se mostró. |
| `REVIEW_NOT_AVAILABLE` | La pregunta sigue sin responder o fue correcta. |
| `INCOMPLETE_TEST` | Quedan preguntas pendientes de responder. |
| `ATTEMPT_SAVE_ERROR` | Falló `POST /intentos` o la API devolvió un resultado incompatible con el intento. |
| `ATTEMPTS_HTTP_ERROR` | El adaptador recibió un estado HTTP de error y la API no indicó un código. |

También se propagan los errores de Lección. Si falla la confirmación del progreso después de guardar el intento, repite `submitAttempt` con la misma sesión para reintentar la confirmación.

## Datos, privacidad y coste

La selección, el barajado y la explicación usan el catálogo empaquetado. Al terminar, se envían el tipo, la lección, la entrada y las parejas `{ questionId, chosen }`. `chosen` es el índice del catálogo. El alumno se identifica en la API por el token. La API corrige el intento y contabiliza los fallos por tramo para el panel. El test consume **0 € de inferencia por alumno y mes**. [Contrato de intentos](../../docs/recursos.md#intentos-un-solo-formato)

## Cómo comprobarlo

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
```

Las pruebas usan el banco de la `1.2`, Lección y Perfil. La suite de Cuentas ejecuta el flujo de Test contra las rutas del servidor con SQLite temporal, incluidos el aprobado, el suspenso y el reintento de confirmación de progreso. [Comprobación por HTTP local y demo](../../api/README.md#comprobaciones-de-node-y-expo-go)
