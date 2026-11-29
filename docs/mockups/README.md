# Mockups de las pantallas

[propuestas-diseno.html](propuestas-diseno.html) es una copia de la página de propuestas de diseño
([versión en línea](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb)). Tiene 8 pantallas, cada una con 3 layouts,
7 estilos y 11 paletas. Para verla, descarga el fichero y ábrelo en el navegador (GitHub no muestra HTML).

Los textos de los mockups son de ejemplo ("React desde cero", "Lucía"). En la app el contenido sale del catálogo de Java
([src/data/README.md](../../src/data/README.md)).

## Combinación elegida

**Estilo Agrupado (tipo iOS) · paleta 480 original · layouts `22331131`**
→ [abrir con esta combinación](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)
(en local: `propuestas-diseno.html#agrupado-p480-22331131`).

La dirección guarda la selección: `#<estilo>-<paleta>-<layout de cada pantalla>`. Los 8 dígitos son el layout (1, 2 o 3) de cada pantalla,
en el orden de la tabla de abajo.

> **Ojo:** las entradas de Lección y Perfil de la bitácora enlazan `22331131`, que cambia dos pantallas:
> Cursos 2 · Cuadrícula (en vez de 3 · Pestañas) y Test 3 · Tarjeta (en vez de 1 · Lista). Hay que decidir cuál es la buena.

## Qué pide cada pantalla al backend

Barra inferior en todas: Inicio · Cursos · Repaso · Perfil. Lección, Test y Shorts cuelgan de Cursos.

| # | Pantalla | Layout elegido | Datos y lógica que necesita | Dónde está |
|---|---|---|---|---|
| 1 | Inicio | 2 · Vídeo grande | Saludo, última lección a medias con su minuto y lo que falta ("te quedan 6 min"), lista de cursos nuevos/tendencia | `src/inicio` + `src/cursos` (rama Inicio, PR #10) |
| 2 | Cursos | 2 · Cuadrícula | Tarjeta por curso con anillo de % de avance y "Lección N de M" o "Sin empezar"; botón "Ver cursos terminados (N)" | `src/cursos` (rama Cursos) |
| 3 | Lección | 3 · Acciones | Vídeo de YouTube, título y módulo; tres accesos con datos: duración del vídeo, nº de shorts y nº de preguntas; "¿Ya sabes esto?" para hacer el test antes y saltar la lección | `src/leccion` (rama Lección) |
| 4 | Test de la lección | 3 · Tarjeta | Pregunta n de N con opciones A–D, corrección, y si falla, aviso arriba y "Ver MM:SS" que abre el tramo (`segmentId`) que lo explica. Aprobar antes de ver = saltar la lección | **Falta**: banco de preguntas vacío (`questions: []` en las 15 lecciones) y servicio de test |
| 5 | Shorts | 1 · Texto arriba | Feed vertical de clips; "Ver en el vídeo" (abre el tramo completo) y "Preguntar al tutor". El mockup pinta código, pero el catálogo no lo tiene: en su lugar van `title` y `reason` | Datos listos (`getShorts`, `getAllShorts`, `getShortSegment`); **falta** la pantalla |
| 6 | Repaso: tests | 1 · Generador | Elegir curso, lecciones y nº de preguntas → test de repaso; historial con nota y la pregunta fallada | **Falta**. Sin IA en tiempo real si se sacan preguntas del banco pregenerado (SPEC §9) |
| 7 | Repaso: tutor | 3 · Conversación | Chat limitado al curso, con enlaces "Ver MM:SS" al vídeo. Aviso: "El tutor recibe tu id de alumno, no tu nombre ni tu email" | **Falta**. En la SPEC está como "fuera" del 30/11 |
| 8 | Perfil | 1 · Resumen | Nombre e iniciales, nº de cursos, lecciones hechas, % de aciertos; Certificados, Mis datos y privacidad, Notificaciones, Ajustes | `src/perfil` (rama Perfil) |
