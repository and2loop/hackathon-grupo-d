# Instrucciones del agente banco de preguntas

> Cómo se escribió el banco de preguntas de `src/data/manifest.json` (Claude Opus 5.5 en T3 Code, 29/11/2026).
> «Andrés» es quien dirigió el trabajo y validó cada decisión. El pipeline es un proyecto local aparte de este repo
> (el mismo del [segmentador](segmentador-instrucciones.md)); las rutas como `preguntas/` o `data/` son relativas a él.
> Lo que hizo el agente y lo que gastó está en la [ficha](banco-preguntas.md).

## Encargo

Rellenar `questions` de cada lección con preguntas fieles al vídeo. Cada pregunta apunta al tramo que la explica (`segmentId`), así que cada fallo lleva al alumno al segundo exacto del vídeo. Es la pieza que cierra el ciclo de la [idea original](../SPEC.md#10-idea-original).

## Decisiones de Andrés

| Tema | Decisión | Por qué |
| --- | --- | --- |
| Lección 1.1 | Sin banco: se completa viendo el vídeo | Es la presentación del curso; las preguntas serían de detalle |
| Test de la lección | Fijo: 8 preguntas clave, las mismas antes y después del vídeo; se aprueba con 6 | Todos hacen el mismo test, el resultado es comparable y el panel cuenta fallos sobre las mismas preguntas. Las clave son las que de verdad hace falta saber |
| Variantes | 3 por pregunta clave, del mismo tramo; en cada intento sale una | Que repetir el test hasta acertar no sirva. Con las opciones barajadas, memorizar no compensa |
| Tamaño | 24–30 preguntas por lección: 24 clave y hasta 6 solo para Repaso | Repaso mezcla lecciones, así que el total (unas 400) da variedad. Más por lección acabaría en detalles sin importancia |
| Completar una lección | Con banco, solo aprobando el test (`test_passed`) | Es lo que ya hacía Lección; se ajustaron las pruebas en vez del servicio |
| Cómo llega a la app | Pipeline → rama `Catalogo` → fusión en `Test-de-la-lección` | El catálogo solo se cambia en `Catalogo` y no se edita a mano |
| Generación | Piloto propio (1.2 y 3.3) y después 3 subagentes, uno por módulo | El piloto fija el criterio; los subagentes van en paralelo con las mismas reglas |

## Formato en el pipeline

Un fichero `preguntas/<lección>.yaml` por lección:

```yaml
lesson: "3.3"
questions:
  - id: q16
    slot: 6              # 1–8: pregunta clave; sin slot: solo Repaso
    segment: "3.3.4-e"   # tramo de esta lección que explica la respuesta
    s: [72, 73, 74]      # frases de ese tramo que la justifican (no se exporta)
    nivel: aplicar       # recordar | entender | aplicar (no se exporta)
    prompt: "…"
    options: ["…", "…", "…", "…"]
    correct: 0
    explanation: "…"     # se enseña al alumno después de responder
```

- `pipeline preguntas [lecciones]` valida y genera `data/review/preguntas.md`, el informe para revisar. Para cada pregunta enseña el enunciado, las opciones con la correcta marcada, el tramo con su minuto y enlace a YouTube y el texto de las frases que la justifican.
- `--barajar` recoloca la correcta en una posición equilibrada y sin patrón. El orden sale de una semilla fija por lección, así que lanzarlo dos veces da lo mismo. Se escribe siempre la correcta como A y se baraja al final.
- `pipeline export` copia las preguntas a `questions` del manifest como `{ id, prompt, options, correct, segmentId, explanation, testSlot }` (`schemaVersion` 3). Si alguna pregunta tiene errores, no exporta.

**Lo que comprueba el validador:**
- el tramo es de la lección;
- las frases `s` están dentro del tramo;
- hay 4 opciones con texto y distintas, y `correct` es un índice válido;
- no hay «todas/ninguna de las anteriores»;
- hay 8 claves con exactamente 3 variantes cada una, y las variantes de una clave comparten tramo.

**Avisos:** más de 24–30 preguntas, una letra correcta en más del 40 %, claves de nivel recordar, claves que comparten tramo y tramos sin pregunta.

## Reglas de calidad (las mismas para el agente y los subagentes)

1. **Fiel al tramo.** La única fuente es el texto del tramo (`data/review/texto/<lección>.md`): la transcripción automática, con sus índices de frase. La respuesta se tiene que poder comprobar leyéndolo. En las de aplicar con otros números, la regla tiene que estar en el tramo y la explicación enseña la cuenta.
2. **Que se pueda responder sin ver la pantalla.** Si el vídeo lee algo de una diapositiva que el audio no deja claro, no se pregunta, o se ponen en el enunciado los datos o las instrucciones necesarias.
3. **Cada cuenta, traza o expresión se comprueba paso a paso.** Si el profesor se equivoca o el audio es ambiguo, no se usa.
4. **Tres niveles de la taxonomía de Bloom** (simplificada): recordar, entender y aplicar. Las clave son de entender o aplicar, una por apartado importante y mejor de tramos con short (los momentos clave según la rúbrica de los shorts).
5. **4 opciones creíbles:** errores típicos de un principiante, del mismo tipo y de longitud parecida. Nada de opciones absurdas ni de pistas.
6. **Español claro para alumnos que pueden ser menores:** frases cortas, tuteo y sin copiar los errores del reconocimiento de voz.
7. **Revisión:** Andrés validó el piloto. Después, otros subagentes verificaron cada pregunta contra el texto de su tramo.

## Límites

- Solo trabaja con el contenido del curso: ningún dato de alumnos llega a la IA.
- No edita `manifest.json` a mano. Solo exporta con el pipeline, y en la rama `Catalogo`.
- No hace push sin permiso, ni se pone como coautor en commits ni en PR.
