# Tutor digital · 480 Academy

El tutor digital es el **chat con IA** en el que el alumno pregunta dudas sobre la lección en la que está. Responde **solo sobre el temario** y enlaza al minuto del vídeo que lo explica («Ver 03:12»). La conversación **vive en el móvil**; las respuestas vienen de nuestra API (`POST /tutor`), que añade el texto de la lección y llama al modelo. [Mockup Repaso tutor 3 · Conversación](../mockups/README.md)

## Crear el servicio

El envío (`send`) es el mismo transporte autenticado que ya usan Cursos y Perfil; el almacén guarda la conversación en AsyncStorage.

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createHttpRecords } from './src/almacenamiento/http.js';
import { createTutorService } from './src/tutor/index.js';
import { createAsyncStorageConversationStore } from './src/tutor/storage.js';

export const tutor = createTutorService({
  store: createAsyncStorageConversationStore(AsyncStorage),
  send: createHttpRecords(enviar), // el transporte de la sesión activa
});
```

Con `perfil`, pásalo para que Perfil pueda borrar el historial: `createProfileService({ courses, profileStore, tutor })`.

## Llamada | Devuelve

| Llamada | Devuelve |
| --- | --- |
| `tutor.history(studentId)` | La conversación completa, en orden: `{ role: 'user'\|'assistant', text, citations? }[]`. Vacía si no hay nada. |
| `tutor.ask(studentId, { lessonId, question })` | La respuesta del tutor: `{ answer, citations, usage, messages }`. `citations` son los tramos citados: `{ segmentId, seconds, label: 'Ver 03:12' }`. `usage` es `{ used, limit, remaining }`, para pintar «te quedan N preguntas hoy». La llamada guarda el intercambio en el móvil. |
| `tutor.deleteHistory(studentId)` | `'deleted'` si había conversación, `'empty'` si no. Es lo que espera Perfil en «Mis datos y privacidad». |

**`question`:** entre 1 y 600 caracteres (constantes `LIMITE_PREGUNTA`). **`lessonId`:** obligatorio; el tutor responde sobre la lección en la que está el alumno (Repaso le pasa la lección que está repasando). La API solo recibe la pregunta, los últimos 4 mensajes (`MAXIMO_MENSAJES`) y esa lección.

En cada tarjeta del chat: el texto (`answer`), y debajo de cada respuesta los enlaces de `citations` con su `label`; al pulsar, se abre el tramo con `lesson.videoFromShort` o `getQuestionTarget` del `segmentId`.

## Código | Cuándo ocurre

| Código | Cuándo ocurre |
| --- | --- |
| `QUESTION_EMPTY` | La pregunta está vacía. Se valida en la app, sin gastar llamada ni cuota. |
| `QUESTION_TOO_LONG` | Pasa de 600 caracteres. Igual que la anterior. |
| `INVALID_TUTOR_CONTEXT` | Falta la lección, los mensajes no son válidos o pasan de 4 (`TutorError`). |
| `LESSON_NOT_FOUND` | La lección no existe (404 de la API). |
| `TUTOR_LIMIT` | Límite de mensajes por alumno y día (429): 20 preguntas (`LIMITE_MENSAJES_DIA`). |
| `MODEL_NOT_DEFINED` | La API no tiene modelo configurado (503): solo en un despliegue sin modelo. |
| `TUTOR_HTTP_ERROR` | No hay conexión, o la API respondió algo que la app no entiende. |
| `STORAGE_ERROR` | No se ha podido leer o guardar la conversación en el móvil. La respuesta no se pierde: se puede reintentar. |

`TutorError.code` está en mayúsculas y su mensaje, en español, como en el resto de módulos.

## Datos, privacidad y coste

- **En el móvil:** la conversación (preguntas, respuestas y citas). El borrado desde Perfil la elimina del dispositivo; como no hay copia en la API, con eso basta.
- **En la API:** solo un contador de mensajes por alumno y día (SQLite), para el límite. Nunca guarda el texto de las preguntas.
- **Hacia el modelo:** la pregunta, los últimos 4 mensajes y el texto de la lección. La API **borra emails, teléfonos y DNI** antes de llamar al modelo; el `studentId` y el nombre no salen de la API (la usa solo para el contador). [SPEC §6](../../SPEC.md#6-modelo-de-datos-y-flujo-hacia-la-ia)
- **Coste:** depende del modelo, que está **por definir** (SPEC §2). Para la demo, la API lleva un **modelo de demostración extractivo** que responde con frases del catálogo: 0 €, sin claves y sin salir de nuestro servidor. Cuando llegue la IA local, se inyecta con la misma interfaz en `createApiServer(db, { modelo })`.

## Cómo comprobarlo

El tutor **sí** necesita las transcripciones (su modelo responde con el texto de la lección), así que usa su propio cargador, distinto del de Cursos, que las prohíbe:

```sh
node --import ./tests/tutor/catalog-loader.mjs --test tests/tutor/*.test.mjs
```

Las 14 pruebas de `tests/tutor` comprueban, con la API real en memoria y sin red: que la respuesta cita un tramo existente de la lección con su «Ver MM:SS»; que al modelo no llega ni el email, ni el teléfono, ni el DNI, ni el `studentId`, ni el nombre; el límite diario (20 y 429 al 21.º, y por alumno); los errores de lección y campos inválidos; `modelo: null` y un modelo que falla; y en la app: el historial por alumno, los últimos 4 mensajes, el borrado desde Perfil y los códigos de error.

Con la red aislada en Linux: `unshare --user --map-root-user --net <comando>`. En Expo Go: entra con una cuenta, abre Repaso → Tutor, pregunta algo de la lección («¿Qué es un algoritmo?») y comprueba que la respuesta trae su enlace al minuto; repite 20 veces para ver el aviso del límite, y borra el historial desde Perfil → Mis datos y privacidad.
