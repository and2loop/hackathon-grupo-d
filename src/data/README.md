# Catálogo del curso (`src/data`)

Guía para personas y agentes que trabajen en las pantallas. Aquí está todo el contenido del curso que usa la app.
**No se edita a mano:** lo genera un pipeline offline (ver [agents/segmentador-instrucciones.md](../../agents/segmentador-instrucciones.md)).
La app nunca procesa vídeo: solo lee estos ficheros.

| Fichero | Qué es |
|---|---|
| `manifest.json` | Curso → módulos → lecciones → apartados → tramos, y los shorts de cada lección. Con el banco de preguntas son unos 330 KB, empaquetados en la app (no hace falta red). |
| `transcripts/<lección>.json` | Transcripción por frases de cada lección (`1.1.json` … `4.3.json`). Se cargan solo cuando se piden. |
| `catalog.js` | Tipos documentados con JSDoc y helpers. **Importad siempre desde aquí**, no el JSON directamente. |

## El curso

"MEGA Curso JAVA desde 0 [DAM - DAW]" del canal Aula en la nube: los 15 primeros vídeos de la lista de SPEC.md, apartado 8.
Los 15 forman el tema 1 del curso original (introducción a la programación con pseudocódigo, todavía sin Java).
El curso no traía temario; el nuestro es este:

| Módulo | Lecciones |
|---|---|
| 1 · Presentación e introducción a la programación | 1.1 Presentación del curso · 1.2 Problemas, algoritmos y programas |
| 2 · Representación de algoritmos y expresiones | 2.1 Representación de algoritmos · 2.2 Datos, variables y expresiones aritméticas · 2.3 Expresiones lógicas y operadores relacionales · 2.4 Operadores lógicos |
| 3 · Instrucciones y estructuras de control en pseudocódigo | 3.1 Instrucciones · 3.2 Alternativas (SI) · 3.3 Bucles y MIENTRAS · 3.4 Ejercicio: multiplicar sumando · 3.5 REPETIR-MIENTRAS · 3.6 PARA |
| 4 · Ejercicios y seguimiento de algoritmos | 4.1 Ejercicios resueltos · 4.2 Seguimiento de algoritmos · 4.3 Bucles anidados |

En total: 4 módulos, 15 lecciones, 72 apartados, 185 tramos, 51 shorts y el banco de preguntas de 14 lecciones (todas menos la 1.1).

## Cómo se organiza

```
course
└── modules[]            id "1"            Módulo: agrupa vídeos por tema
    └── lessons[]        id "1.2"          Lección = UN vídeo de YouTube (video.youtubeId, video.duration)
        ├── sections[]   id "1.2.1"        Apartado del temario dentro del vídeo
        │   └── segments[] id "1.2.1-a"    Tramo: trozo del vídeo de 30–90 s, destino de las preguntas
        ├── shorts[]     id "1.2.1-b-s"    Momento importante: un trozo de UN tramo (1–6 por lección)
        ├── transcript   "transcripts/1.2.json"
        └── questions[]  id "1.2-q1"         Banco: test fijo (testSlot 1–8) y preguntas de Repaso
```

- **Ids estables.** Un tramo es el id del apartado más una letra (`1.2.1-a`, `1.2.1-b`). Se pueden guardar en el progreso del alumno.
- **Tiempos en segundos.** `start` y `end` son enteros. Para mostrarlos, usad `secondsToMMSS(s)`, que devuelve "MM:SS".
- **Contenido fiel.** `title` y `explanation` de cada tramo, y `title` y `reason` de cada short, salen solo de lo que se dice en ese trozo del vídeo.
- **Qué falta.** No hay `code` ni `highlight` como en los mocks antiguos de Shorts: de una transcripción no se puede sacar código fiable.
- **Huecos entre tramos.** Las introducciones ("en este vídeo veremos…") y los cierres de cada vídeo no tienen tramo, pero sí están en el vídeo completo.

## Cómo se usa en las pantallas

**Lección.** Con `findLesson(id)` tenéis el título, la duración y los apartados. Con `getNextLesson(id)`, la siguiente lección.
El vídeo completo se reproduce con su `video.youtubeId`.

**Shorts.** No son el vídeo troceado entero: son una **selección de los momentos importantes** de cada lección
(una definición o regla clave, un contraste, un error típico, un ejemplo resuelto, una analogía…).
`getShorts(lessonId)` devuelve los de una lección en orden de vídeo, y `getAllShorts()` todos los del curso, para un feed.
Cada short tiene `title`, `kind` (tipo de momento) y `reason`, una frase para el alumno con lo que se lleva; se puede mostrar debajo del vídeo.
Su duración es variable: dura lo que dura la idea, y siempre cabe dentro de un tramo (`segmentId`).
Para un botón de "ver completo", `getShortSegment(short)` devuelve ese tramo, con su `explanation`.
El modo es `virtual`, así que no hay mp4: cada short es el mismo vídeo de YouTube reproducido entre `start` y `end`.
Con `react-native-youtube-iframe`:

```jsx
import YoutubePlayer from 'react-native-youtube-iframe';
import { findLesson, getShorts } from '../data/catalog';

const lesson = findLesson('3.3');
const short = getShorts('3.3')[0];

<YoutubePlayer
  height={220}
  videoId={lesson.video.youtubeId}
  play
  initialPlayerParams={{ start: short.start, end: short.end, controls: false, modestbranding: true }}
/>
// Debajo: short.title y short.reason. "Ver completo": getShortSegment(short).
```

**Test.** Cada lección, menos la 1.1 (la presentación, que se completa viendo el vídeo), tiene un banco de 24–30 preguntas en dos partes:

- **Test fijo de la lección:** 8 preguntas clave, cada una con 3 variantes (`testSlot` de 1 a 8). Las 3 variantes de una clave tratan la misma idea y apuntan al mismo tramo, pero cambian el enunciado, el ejemplo o los números. En cada intento sale una variante de cada clave, así que repetir el test no sirve para memorizarlo. Se aprueba con 6 de 8. El mismo test sirve antes del vídeo («¿Ya sabes esto?», para saltarse la lección) y después (para pasar a la siguiente). `getTestSlots(lessonId)` devuelve las 8 claves con sus variantes.
- **Solo para Repaso:** el resto (`testSlot: null`). El test de repaso puede usar todas las preguntas del banco, también las variantes.

Las clave son de entender o aplicar y cubren los apartados importantes de la lección. Por eso, si el alumno falla en el test previo, sabe qué apartados tiene que ver.

Cada pregunta lleva `segmentId`, no un segundo suelto. Si el alumno falla, `getQuestionTarget(question)` devuelve el tramo al que mandarlo: abrid el vídeo en `segment.start` y mostrad `segment.title`. La correcta es `options[correct]`. Barajad las opciones al mostrarlas, porque en el catálogo la correcta ya va en una posición al azar, pero siempre la misma. `explanation` se enseña después de responder. Para el historial o la API, `findQuestion(id)` devuelve la pregunta con su lección.

**Cómo se hicieron las preguntas.** Las escribió Claude Opus 5.5 leyendo el texto de cada tramo, y otro agente las verificó ([ficha](../../agents/banco-preguntas.md)). Cada pregunta se puede comprobar en su tramo. Se mezclan tres niveles de la **taxonomía de Bloom**, una clasificación clásica de objetivos de aprendizaje, simplificada:

| Nivel | Qué comprueba | Ejemplo |
|---|---|---|
| Recordar | Que sabes repetir una definición o un dato | «¿Qué es un algoritmo?» |
| Entender | Que sabes explicar por qué o distinguir dos ideas | «¿Por qué el REPETIR-MIENTRAS se ejecuta al menos una vez?» |
| Aplicar | Que sabes usarlo en un caso nuevo: clasificar un ejemplo, evaluar una expresión o seguir un algoritmo | «Con base 2 y exponente 4, ¿cuánto vale el contador al salir?» |

Un test solo de recordar mide memoria, no aprendizaje. Las de aplicar son las que mejor dicen si alguien puede saltarse el vídeo. El nivel no se exporta: sirve para revisar el equilibrio en el pipeline.

**Transcripción.** `loadTranscript(lessonId)` devuelve `{ sentences: [{ i, start, end, text }] }`.
`segment.sentences = [a, b]` son la primera y la última frase de un tramo, por si queréis mostrar su texto.
La transcripción sale de los subtítulos automáticos de YouTube: no tiene puntuación y puede tener algún error de reconocimiento.

## Helpers de `catalog.js`

| Helper | Devuelve |
|---|---|
| `course`, `catalog` | El curso y el manifest completo |
| `findLesson(lessonId)` / `findModuleOfLesson(lessonId)` | La lección / su módulo |
| `findSegment(segmentId)` | `{ segment, section, lesson, module }` |
| `getSegments(lessonId)` / `getShorts(lessonId)` | Los tramos / los shorts de una lección |
| `findShort(shortId)` | `{ short, lesson, module }` |
| `getAllShorts()` | Todos los shorts del curso en orden, cada uno con su `lessonId` |
| `getShortSegment(short)` | El tramo completo que contiene el short |
| `getQuestionTarget(question)` | El tramo que explica una pregunta |
| `getQuestions(lessonId)` | El banco completo de una lección (clave y Repaso) |
| `getTestSlots(lessonId)` | El test fijo: 8 listas (clave 1–8) con las 3 variantes de cada una; `[]` si no hay test |
| `findQuestion(questionId)` | `{ question, lesson, module }` |
| `getNextLesson(lessonId)` | La lección siguiente (o `undefined`) |
| `loadTranscript(lessonId)` | La transcripción (carga perezosa) |
| `secondsToMMSS(seconds)` | "MM:SS" (o "H:MM:SS") |
| `youtubeUrl(youtubeId, start)` | URL de YouTube que empieza en ese segundo |

## Si hay que cambiar algo

Pedid el cambio en el pipeline (temario, tramos, títulos) y que vuelva a exportar: si se edita el JSON a mano, se pierde en la siguiente exportación.
Si cambia la forma de los datos, sube `schemaVersion`. Ahora vale 3:
- en la versión 2, los shorts pasaron de ser todos los tramos con `isShort` a una lista `shorts` aparte;
- en la 3, las preguntas tienen `testSlot` (pregunta clave del test fijo o `null`).
