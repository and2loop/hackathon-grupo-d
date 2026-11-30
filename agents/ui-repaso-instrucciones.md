# Interfaz · Repaso y tutor digital

Plan del hilo `UI-Repaso` (issues #18, #7 y #3). Pantallas: la pestaña Repaso y `/tutor`.

## Qué se hace

| Fichero | Qué es |
| --- | --- |
| `app/src/app/(tabs)/repaso.js` | Pestaña Repaso: selector «Tests \| Tutor» arriba. Acepta `pestana` (`'tests'` o `'tutor'`). |
| `app/src/app/tutor.js` | El chat como pantalla propia, abierta desde Lección y Shorts (`lessonId?`, `segmentId?`). |
| `app/src/componentes/repaso/Segmentado.js` | Control segmentado tipo iOS, como el del mockup. |
| `app/src/componentes/repaso/Generador.js` | Mockup 6, layout 1: casillas por módulo, número de preguntas y «Generar test». |
| `app/src/componentes/repaso/TestDeRepaso.js` | Tarjeta de pregunta, corrección, «Ver MM:SS» y nota final. |
| `app/src/componentes/repaso/Historial.js` | «Tests anteriores»: fecha, nota y fallos con su «Ver MM:SS». |
| `app/src/componentes/repaso/TestsDeRepaso.js` | Junta generador, test e historial y guarda el test en curso. |
| `app/src/componentes/tutor/Chat.js` | Mockup 7, layout 3: el chat que usan la pestaña y `/tutor`. |

## Contratos que se usan

- `servicios.repaso`: `listLessons`, `startReview`, `answerReview`, `reviewQuestion`, `submitReview`, `history` ([README](../src/repaso/README.md)).
- `servicios.tutor`: `history`, `ask` ([README](../src/tutor/README.md)).
- `servicios.courses.getResumeTarget(studentId, COURSE_ID, 'video')`: lección por defecto del tutor.
- Catálogo (`app/src/catalogo.js`): `course`, `findSegment`, `findShort`, `findLesson`, `secondsToMMSS`.
- Navegación (`app/src/navegacion.js`): `abrirDestino`, `irALeccion`.

## Decisiones de interfaz

- **El test sigue donde estaba al volver del vídeo:** la sesión del test vive en el estado del componente de la pestaña, que no se desmonta al abrir Lección encima (pila de Expo Router).
- **Número de preguntas:** botones − / + entre 1 y 30 (sin dependencias nuevas). Por defecto, 10.
- **Lección del tutor:** el parámetro `lessonId`; si no llega, la que sigue el alumno (`getResumeTarget`); si no hay (alumno nuevo o curso terminado), la primera lección del curso. Se cambia con un selector sencillo (lista desplegable dentro de la pantalla).
- **«Sobre: <tramo>»:** si llega `segmentId` (desde un short), se muestra el título del tramo. Si el id es de un short, se resuelve su tramo.
- **Aviso de privacidad:** el del mockup («recibe tu id de alumno») está mal (SPEC §6). Andrés eligió la versión corta: «El tutor digital no sabe quién eres».
- **Modelo:** está por definir; la demo usa uno extractivo. La interfaz no promete nada que no haga (sin «IA que lo sabe todo» ni sugerencias inventadas).
- **Errores en español:** se muestra `error.message` del servicio; `TUTOR_LIMIT` y la falta de conexión tienen su propio aviso.

## Cómo se comprueba

- `cd app && npx expo export --platform android --output-dir /tmp/export-repaso`.
- Las dos suites de Node de `AGENTS.md`.
- Recorrido en el navegador contra la API propia (puerto 3104, web 8104) con la cuenta de avance.
- Pendiente para Andrés: probarlo en el móvil con Expo Go.

## Problemas

- **La API no responde a CORS**, así que la app en el navegador (`expo start --web`, otro puerto) no puede llamarla. En el móvil no pasa: Expo Go no aplica CORS.
  **Resolución:** para las capturas usé un proxy local con CORS fuera del repo (puerto 3114 → 3104). No se ha tocado `api/`.
- **El teclado tapaba la caja del chat** con Android en modo *edge-to-edge* (SDK 58): la ventana ya no se encoge sola.
  **Resolución:** `KeyboardAvoidingView` con `behavior="padding"` en las dos plataformas, como dice la guía de Expo; en `/tutor`, con `useHeaderHeight()` como desfase. Falta probarlo en el móvil.

## Herramienta y modelo

Claude Code (Opus 5.5) dentro de T3 Code.
