# Interfaz · Inicio y Cursos (plan)

Rama `UI-Inicio-Cursos` · Issue #1. Pantallas 1 y 2 de los mockups, combinación `agrupado-p480-22331131`.

## Ficheros

| Fichero | Qué hace |
| --- | --- |
| `app/src/app/(tabs)/index.js` | Inicio, layout 2 «Vídeo grande» |
| `app/src/app/(tabs)/cursos.js` | Mis cursos, layout 2 «Cuadrícula» |
| `app/src/app/curso/[courseId].js` | Temario de un curso (ruta nueva) |
| `app/src/componentes/cursos/` | Anillo de avance, tarjeta de curso y `useCargaAlVolver` |
| `app/src/componentes/inicio/` | Tarjeta grande de «Continuar» y fila de descubrimiento |

No se toca nada compartido (`package.json`, `sesion.js`, `servicios.js`, `navegacion.js`, `tema.js`, `componentes/*.js`, layouts) ni `src/` o `api/`.

## Inicio

- Saludo «Hola, {nombre}» con `useSesion().sesion.nombre`.
- `home.getHome(studentId)` al entrar y cada vez que se vuelve a la pestaña.
- Con `continuation`: tarjeta grande con la miniatura ligera de YouTube (`mqdefault.jpg`, ~10 KB), barra de avance y `MM:SS / MM:SS`. Debajo, «Continuar {curso}» (o «Empezar» si `not_started`), `{lessonId} {título}`, el módulo y «te quedan N min». Un toque: `irALeccion(router, { lessonId, positionSeconds })`.
- Sin `continuation` y con cursos en `discovery`: la misma tarjeta con el primer curso del descubrimiento y el botón «Empezar el curso». Llama a `home.startCourse` y abre el destino con `abrirDestino`. Ese curso no se repite en la lista de abajo.
- Sin `continuation` ni cursos: «Has terminado los cursos disponibles…» y botón a Mis cursos.
- Descubrimiento: secciones Novedades, Tendencias, Promocionados y Explorar cursos; las vacías se ocultan. Tocar un curso lo empieza igual que el botón.

## Cursos

- `courses.listMyCourses(studentId)` al entrar y al volver a la pestaña.
- Cuadrícula de 2 columnas: tarjeta por curso activo con anillo de % (`completedLessons / totalLessons`) y `progressLabel` («Lección N de M» o «Sin empezar»).
- Botón «Ver cursos terminados (N)»: despliega debajo las tarjetas de `completed` (desactivado si N = 0).
- Sin cursos: «Todavía no tienes cursos. Elige uno en Inicio» y botón a Inicio.
- Tocar una tarjeta abre `/curso/[courseId]`. No se supone que haya un solo curso.

## Temario (`/curso/[courseId]`)

- `courses.getCourseOutline(studentId, courseId)`: cabecera con título, anillo y `progressLabel`; un `Grupo` por módulo y una `Fila` por lección con su estado («Pendiente», «En curso», «Completada») y la duración.
- Tocar una lección: `courses.getLessonTarget(studentId, courseId, lessonId, 'video')` y `irALeccion` con su `positionSeconds`.
- Se refresca al volver de Lección.

## Detalles

- El anillo se dibuja con `View` (dos semicírculos que giran), porque `react-native-svg` no está en `package.json` y no queremos añadir dependencias.
- Recarga al volver: `useFocusEffect` de expo-router. Mientras recarga se mantiene la vista anterior (sin parpadeo de «Cargando…»).
- Errores: `ErrorConReintento` con el mensaje en español del servicio.

## Comprobación

- `npx expo export --platform android` sin errores.
- Las dos suites de Node de `AGENTS.md`.
- En el navegador contra la API en el puerto 3101: cuenta con avance (Inicio continúa la 3.2 en 01:36) y cuenta nueva (sin cursos, botón «Empezar»).

### Resultado (30/11)

- `expo export --platform android`: empaqueta sin errores. Pruebas: 93 en la suite general y 15 en la del tutor, sin fallos.
- Navegador a tamaño Pixel 7, contra la API en 3101:
  - cuenta con avance: Inicio muestra la 3.2 en `01:36 / 09:44` y «te quedan 9 min»; el toque abre `/leccion/3.2?positionSeconds=96`. Cursos: anillo al 47 % y «Lección 8 de 15». El temario marca 7 completadas, la 3.2 «En curso» y abre cada lección en su marcador;
  - cuenta nueva: Cursos vacío con «Todavía no tienes cursos»; Inicio con «Empezar el curso», que abre `/leccion/1.1?positionSeconds=0`. Al volver, Inicio y Cursos ya muestran el curso («Sin empezar», 0 %);
  - recarga al volver: con la pestaña abierta se cambió el marcador por la API y, al volver a Inicio, se vio el nuevo minuto.
- **Aviso:** la API no envía cabeceras CORS, así que en el navegador (`expo start --web`) no se puede entrar. Para probar se usó un proxy temporal fuera del repo que las añade. En Expo Go no afecta: CORS solo existe en navegadores.

## Herramienta y modelo

Claude Code (T3 Code) con Claude Opus 5.5.
