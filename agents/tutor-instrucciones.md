# Tutor digital · plan de la [Issue #7](https://github.com/and2loop/hackathon-grupo-d/issues/7)

**Alumno · Tutor digital para preguntar dudas** · imprescindible · 3 h · rama `Repaso-tutor` (sobre `Cuentas`, que crea `api/`).
Ejecutado por Pedro con un agente de IA (MiMo en OpenCode), 29/11/2026.

## Qué se pide (criterios de la issue)

1. Responde **solo sobre el temario del curso y la plataforma**.
2. **Enlaza al minuto** del vídeo que lo explica («Ver 03:12»).
3. Al modelo solo llegan la **pregunta, los 4 últimos mensajes y el texto de la lección**; nunca datos del alumno.
   La API **borra emails y teléfonos** (y DNI) antes de llamar al modelo.
4. **Límite de mensajes por alumno y día**, y el historial se puede **borrar desde Perfil**
   (`tutor.deleteHistory(studentId)` → `'deleted'` | `'empty'`).

## Decisiones (acordadas antes de programar)

| Decisión | Elección | Por qué |
| --- | --- | --- |
| Modelo detrás de `POST /tutor` | **Modelo de demo inyectable**: `createApiServer(db, { modelo })`, con un modelo de demo **extractivo incluido** por defecto | El modelo real está «por definir» (SPEC §2). La demo necesita que el tutor responda sin claves ni coste; cuando llegue la IA local se inyecta con la misma interfaz. `modelo: null` → `503 MODEL_NOT_DEFINED`. |
| Dónde vive la conversación | **En el móvil** (`src/tutor` + almacén AsyncStorage) | SPEC §5: «Las conversaciones con el tutor digital siguen en el móvil». La API solo guarda el **contador** de mensajes por alumno y día. |
| Contexto de la lección | `lessonId` **obligatorio** | La SPEC pasa al modelo «el texto de la lección». Sin lección no hay temario del que responder. Repaso puede pasar la lección que se está repasando. |
| Cargador de pruebas | **Propio** en `tests/tutor/catalog-loader.mjs` | El de Cursos **prohíbe** las transcripciones; el tutor sí las necesita (AGENTS.md lo anticipa). Por eso el tutor se prueba con su propio `--import`. |

## Cómo se monta

```
api/tutor.js         createTutorService(db, modelo): valida, limpia, limita, llama al modelo
api/modelo-demo.js   crearModeloDemo(): extractivo, responde con frases del tramo y cita su segmento
api/server.js        POST /tutor  +  createApiServer(db, { modelo })
api/base-de-datos.js tabla tutor_mensajes (student_id, dia, cuenta)
api/errores.js       INVALID_TUTOR_QUESTION, INVALID_TUTOR_CONTEXT, LESSON_NOT_FOUND,
                     TUTOR_LIMIT, MODEL_NOT_DEFINED, MODEL_ERROR
src/tutor/storage.js createAsyncStorageConversationStore(backend): historial en el móvil
src/tutor/index.js   createTutorService({ store, send }): history, ask, deleteHistory, privacy
tests/tutor/         catalog-loader (con transcripciones), harness del servidor y 2 ficheros de pruebas
```

## Pasos

1. **API**
   - Tabla y errores nuevos.
   - `createTutorService(db, modelo)`:
     - valida `{ question, lessonId, messages? }` (`messages` como mucho 4);
     - `limpiarDatosPersonales` sobre pregunta y mensajes (emails, teléfonos, DNI/NIE);
     - arma el contexto: título de la lección, sus tramos (`title`, `explanation`, tiempos) y la transcripción;
     - comprueba el límite **antes** de llamar al modelo y lo suma **después** de una respuesta buena (día UTC);
     - llama a `modelo({ lesson, tramos, texto, question, messages })` → `{ text, segmentIds }`;
     - valida las citas con `findSegment` y devuelve `{ answer, citations: [{ segmentId, seconds, label }], usage }`.
   - `POST /tutor` en `createApiServer(db, { modelo })`, con el mismo `authenticate` que el resto de rutas.
2. **Modelo de demo**: puntuación por palabras de la pregunta contra título + resumen + transcripción de cada
   tramo; responde con `title: explanation` del mejor y cita su `segmentId`. Si no hay coincidencia, dice que
   no lo encuentra en esa lección. No inventa: todo sale del catálogo.
3. **App (`src/tutor`)**
   - Almacén de conversación con `read` / `update` / `remove` (patrón de `src/perfil/storage.js`).
   - `createTutorService({ store, send })`: `history`, `ask` (valida → últimos 4 mensajes → `POST /tutor` →
     guarda → devuelve `{ answer, citations, usage }`) y `deleteHistory` (`'deleted'` | `'empty'`).
   - `TutorError` con códigos en MAYÚSCULAS; sin red dentro del servicio: el `send` llega de fuera.
4. **Pruebas** (`tests/tutor`): enlaces al minuto, nada de datos personales en lo que recibe el modelo,
   límite diario (20 y 429 al 21.º), lección inexistente, campos inválidos, `modelo: null`, historial y borrado.
5. **Documentación**: `src/tutor/README.md` (contrato), `api/README.md` (ruta y errores), `docs/recursos.md`,
   `AGENTS.md`, `docs/mockups/README.md`, `BITACORA.md`.

## Fuera de alcance

- La pantalla de Repaso → Tutor (mockup 7): va en `User-interface`.
- El modelo real de IA local (SPEC §2, «por definir») y su coste por alumno.
- Guardar la conversación en la API: queda en el móvil.
