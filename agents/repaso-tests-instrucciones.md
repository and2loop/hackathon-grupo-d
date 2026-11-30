# Repaso: tests · plan de la [Issue #18](https://github.com/and2loop/hackathon-grupo-d/issues/18)

**Alumno · Test de repaso de las lecciones que elija** · deseable · 1,5 h · rama `Repaso-tests` (necesita el banco, que ya está en `main`).
Ejecutado por Pedro con un agente de IA (MiMo en OpenCode), 30/11/2026.

## Qué se pide (criterios de la issue)

1. Elegir **curso, lecciones y número de preguntas**, y generar el test.
2. Las preguntas salen del **banco de esas lecciones**, **primero las que fallé**. Sin IA en tiempo real.
3. Ver los **tests anteriores con su nota** y la pregunta fallada, con su **«Ver MM:SS»** (historial de `GET /intentos`).
4. El test de repaso se guarda con `POST /intentos` con `kind: 'review'` (`lessonId: null`, `entry: null`).

## Decisiones

| Decisión | Elección | Por qué |
| --- | --- | --- |
| Módulo | `src/repaso` con `createRepasoService({ attempts, random })` | Es la pantalla Repaso (mockup 6), como `src/inicio` o `src/leccion`. La pestaña Tutor es otra pieza (`src/tutor`, PR #30) y no hace falta para esta. |
| Rama | Recreada desde `main` | La remota `Repaso-tests` estaba por detrás de `main` (anterior a Cuentas). El repaso no depende del tutor: solo del banco y de los intentos, que ya están en `main`. |
| Selección de preguntas | **falladas** (del fallo más reciente al más antiguo) → **no vistas nunca** → **ya vistas y acertadas**; dentro de cada grupo, barajado | «Primero las que fallé» (issue y SPEC §9); las no vistas dan variedad; dentro del grupo se baraja para no repetir test. |
| Nº de preguntas | `count` entre 1 y 30; si el banco elegido tiene menos, salen todas | El mockup usa «10 preguntas»; 30 es el banco máximo de una lección. |
| Inscripción | **No se exige** | El repaso no cambia el progreso ni completa lecciones. La UI ofrece las lecciones del curso. |
| Lecciones sin banco | Se ignoran (la 1.1); si no queda ninguna pregunta → `NO_QUESTIONS` | El banco empieza en la 1.2; exigirlo sería un error del alumno difícil de entender. |
| Sesión | Estado en `WeakMap` como `createTestService` | Mismo patrón: `answerReview` corrige, `reviewQuestion` da el destino del fallo, `submitReview` guarda una sola vez. |

## Cómo se monta

```
src/repaso/index.js    createRepasoService({ attempts, random }): listLessons, startReview,
                       answerReview, reviewQuestion, submitReview, history
tests/repaso/          pruebas con el cargador estándar (no necesita transcripciones)
```

El `attempts` es el mismo transporte autenticado de Test y Perfil (`createHttpAttempts(enviar)`), que ya
manda `POST /intentos` y lee `GET /intentos` con el formato único de intento.

## Pasos

1. **Servicio**
   - `listLessons(studentId)`: lecciones con banco del curso (`{ lessonId, title, moduleId, moduleTitle, total }`),
     para pintar las casillas del generador.
   - `startReview(studentId, { courseId, lessonIds, count })`: valida curso y lecciones, lee el historial
     (si falla, sigue sin prioridad), parte el banco en falladas/no vistas/vistas y devuelve la sesión.
   - `answerReview`: corrección con `explanation` y `reviewLabel` («Ver MM:SS») si falla; repasar otra
     vez la misma pregunta devuelve la misma corrección.
   - `reviewQuestion`: destino de vídeo del tramo que explica la pregunta fallada, con **su** `lessonId`
     (en un repaso las preguntas vienen de varias lecciones).
   - `submitReview`: guarda con `kind: 'review'` y devuelve la nota (`correct`, `total`, `percentage`).
   - `history(studentId)`: los intentos de repaso, del más reciente al más antiguo, con nota y fallos
     resueltos con el catálogo (`prompt`, `segmentId`, `reviewLabel`, `lessonId`).
   - `RepasoError` con códigos en MAYÚSCULAS.
2. **Pruebas** (`tests/repaso/repaso.test.mjs`): generador con fallos primero, límites y errores, corrección
   con enlace al minuto, guardado del repaso y nota, historial con fallos, y dos pruebas contra la API real
   (validación de `kind: 'review'` y del historial tras reabrir).
3. **Documentación**: `src/repaso/README.md`, `docs/recursos.md` (tabla, sección y puntos de conexión),
   `AGENTS.md` (estado y comando de pruebas), `docs/mockups/README.md` (fila 6) y `BITACORA.md`.

## Fuera de alcance

- La pestaña Tutor del Repaso (`src/tutor`, PR #30) y su pantalla.
- La interfaz del generador (`User-interface`) y probarla en Expo Go.
- El resumen semanal para tutores (Issue #20).
