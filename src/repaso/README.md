# Repaso · Tests · 480 Academy

Genera tests nuevos con el banco de las lecciones que elija el alumno, **primero las que falló**, y guarda el resultado con `POST /intentos`. Sin IA en tiempo real: es inmediato y cuesta 0 €. La pantalla del generador se conecta en `app/src/app/(tabs)/repaso.js` con este contrato. [Mockup Repaso tests 1 · Generador](../../docs/mockups/README.md)

## Crear el servicio

Necesita el mismo transporte de intentos que Test y Perfil (`createHttpAttempts`), que ya manda `POST /intentos` y lee `GET /intentos`.

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createHttpAttempts } from './src/test/index.js';
import { createRepasoService } from './src/repaso/index.js';

export const repaso = createRepasoService({ attempts: createHttpAttempts(enviar) });
```

## Llamada | Devuelve

| Llamada | Devuelve |
| --- | --- |
| `repaso.listLessons(studentId)` | Las lecciones con banco, en orden de temario: `{ lessonId, title, moduleId, moduleTitle, total }[]`. Es lo que pinta las casillas del generador. |
| `repaso.startReview(studentId, { courseId, lessonIds, count })` | El test generado: `{ kind: 'review', courseId, lessonIds, questions: [{ id, prompt, options }] }`. Las preguntas salen del banco de esas lecciones: **primero las falladas** (del fallo más reciente al más antiguo), después las que nunca vio y al final las que ya respondió, barajadas dentro de cada grupo. |
| `repaso.answerReview(studentId, session, questionId, optionIndex)` | Corrección: `{ questionId, optionIndex, correctOptionIndex, correct, explanation, reviewLabel }`. `reviewLabel` es «Ver MM:SS» si falló, `null` si acertó. Repetir la misma opción devuelve la misma corrección; con otra, error. |
| `repaso.reviewQuestion(studentId, session, questionId)` | «Ver en el vídeo» de un fallo: `{ courseId, lessonId, mode: 'video', positionSeconds, segmentTitle }`. El `lessonId` es el de la pregunta, que puede ser de otra lección. |
| `repaso.submitReview(studentId, session)` | Guarda el intento con `kind: 'review'` y devuelve `{ attempt, score: { correct, total, percentage } }`. La segunda llamada devuelve lo mismo sin reenviar. |
| `repaso.history(studentId)` | Los tests de repaso anteriores, del más reciente al más antiguo: `{ id, createdAt, correctAnswers, evaluatedAnswers, percentage, lessonIds, failed: [{ questionId, prompt, lessonId, segmentId, reviewLabel }] }[]`. Solo `kind: 'review'`: los tests de lección no entran. |

**Preguntas por test:** `count` entre 1 y `MAXIMO_PREGUNTAS` (30). Si el banco elegido tiene menos, salen todas (sin error). Las lecciones repetidas se deducen; las que no tienen banco (la 1.1) se ignoran y, si no queda ninguna pregunta, `NO_QUESTIONS`.

El repaso **no exige inscripción** ni toca el progreso: repasar no completa lecciones. El curso tiene que ser el del catálogo (`java-desde-0`).

## Código | Cuándo ocurre

| Código | Cuándo ocurre |
| --- | --- |
| `COURSE_NOT_FOUND` | El `courseId` no es el del catálogo. |
| `LESSON_NOT_FOUND` | No hay `lessonIds`, hay algo que no es una cadena o alguna lección no existe. |
| `INVALID_COUNT` | `count` no es un entero entre 1 y 30. |
| `NO_QUESTIONS` | Las lecciones elegidas no tienen preguntas de repaso (p. ej. solo la 1.1). |
| `SESSION_NOT_FOUND` | La sesión no existe o es de otro alumno (se revisa con el mismo `studentId`). |
| `INVALID_ANSWER` | Opción fuera de rango o pregunta que no está en el test. |
| `ANSWER_ALREADY_REVIEWED` | La pregunta ya estaba corregida con otra opción. |
| `REVIEW_NOT_AVAILABLE` | «Ver en el vídeo» sin una pregunta **fallada**. |
| `INCOMPLETE_TEST` | `submitReview` con preguntas sin responder. |
| `ATTEMPT_SAVE_ERROR` | `POST /intentos` falló o devolvió un intento que no cuadra. |
| `HISTORY_ERROR` | `GET /intentos` falló al leer el historial. |

`RepasoError.code` está en mayúsculas y su mensaje, en español, como en el resto de módulos. Si el historial falla al generar el test, **sigue generando** sin prioridad de fallos (solo `history` avisa con `HISTORY_ERROR`).

## Datos, privacidad y coste

No guarda nada propio: el intento vive en la API (`kind: 'review'`, `lessonId: null`, `entry: null`) y el historial se lee de `GET /intentos`. No hay IA en tiempo real ni datos personales hacia ningún modelo: las preguntas salen del catálogo empaquetado en la app. Coste de inferencia: **0 €**. [SPEC §9](../../SPEC.md#9-coste)

## Cómo comprobarlo

Desde la raíz, con Node 22.15 o superior. No necesita transcripciones, así que usa el cargador estándar de Cursos:

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/repaso/repaso.test.mjs
node --import ./tests/cursos/catalog-loader.mjs --test tests/{analitica,cuentas,cursos,data,inicio,leccion,perfil,repaso,resumen,shorts,test}/*.test.mjs
```

Las 10 pruebas de `tests/repaso` comprueban: el listado de lecciones con banco (sin la 1.1); el generador con preguntas del banco elegido y lecciones deducidas; las falladas primero, del fallo más reciente, y solo las del banco elegido; los errores de curso, lección y número de preguntas; la corrección con «Ver MM:SS» en los fallos; el destino del repaso con el `lessonId` de la pregunta; el guardado una sola vez con su nota; el historial con nota y fallos; el comportamiento si el historial falla; y, contra la API real, el guardado del repaso con su nota y el historial por alumno.

Con la red aislada en Linux: `unshare --user --map-root-user --net <comando>`. En Expo Go: entra con una cuenta, abre Repaso, elige lecciones y un número de preguntas, genera el test, fíjalos y termina; comprueba que aparece en «Tests anteriores» con su nota y que al tocar un fallo abre el vídeo en ese minuto.
