# Integración de Test · 480 Academy

Crea el servicio con la instancia de Lección que ya usa la app. Comparte el mismo adaptador de intentos con Perfil.

```js
import { createHttpAttempts, createTestService } from './src/test/index.js';

const assessments = createHttpAttempts(send);
const lessonTest = createTestService({ lesson, attempts: assessments });
```

`send(studentId, { method, path, body? })` comprueba que el alumno corresponde a la sesión activa, añade el token y devuelve el JSON de la API. Rechaza si falla la petición. Pasa `assessments` a `createProfileService` junto al resto de sus dependencias.

## Operaciones

| Llamada | Devuelve |
| --- | --- |
| `startAttempt(studentId, ids, entry)` | `{ target, questions }` con ocho preguntas en orden de clave. Cada tarjeta contiene `id`, `prompt` y `options` ya barajadas. Devuelve `null` en la `1.1`. `ids` contiene `courseId` y `lessonId`. `entry` admite `before_video` y `after_video`. |
| `answerQuestion(studentId, session, questionId, optionIndex)` | Corrección de la respuesta, índice visual correcto, explicación y `reviewLabel` para el botón «Ver MM:SS» cuando falla. `optionIndex` empieza en cero. |
| `reviewQuestion(studentId, session, questionId)` | Destino de Lección en el segundo inicial del tramo de una pregunta fallada. Pásalo a `lesson.loadLesson`. |
| `getAttempt(studentId, session)` | Las mismas tarjetas y las respuestas corregidas hasta ese momento. Al volver del vídeo, llama con el objeto `session` original que devolvió `startAttempt`. |
| `submitAttempt(studentId, session)` | `{ attempt, passed, progress }`. Guarda las ocho respuestas, aprueba con seis aciertos y devuelve `progress.nextTarget` al aprobar. `progress` es `null` al suspender. |
| `assessments.listAttempts(studentId)` | La respuesta de `GET /intentos` que consume Perfil. |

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

También se propagan los errores de Lección. Si falla la confirmación del progreso después de guardar el intento, repite `submitAttempt` con la misma sesión para reintentar la confirmación.

## Datos, privacidad y coste

La selección, el barajado y la explicación usan el catálogo empaquetado. Al terminar, se envían el tipo, la lección, la entrada y las parejas `{ questionId, chosen }`. `chosen` es el índice del catálogo. El alumno se identifica en la API por el token. La API corrige el intento y contabiliza los fallos por tramo para el panel. El test consume **0 € de inferencia por alumno y mes**. [Contrato de intentos](../../docs/recursos.md#intentos-un-solo-formato)

## Cómo comprobarlo

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
```

Las pruebas usan el banco de la `1.2`, Lección y Perfil reales y un transporte en memoria. La verificación con el servidor de Cuentas y en Expo Go corresponde a la integración.
