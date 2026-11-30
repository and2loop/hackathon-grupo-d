# Demo y presentación · plan

Plan del hilo `Demo` (sesión 2, 30/11). Lo hizo Claude Code (Claude Opus 5.5) en T3 Code, a partir de las instrucciones de Andrés. No toca `app/`, `src/` ni `api/`: las pantallas se terminan en otros 5 hilos a la vez.

## Qué se entrega

| Pieza | Dónde | Para qué |
| --- | --- | --- |
| Script de arranque | `scripts/demo.sh` | Preparar la base de la demo, cargar el panel, arrancar la API y mostrar las direcciones, sin escribir secretos en el repo |
| Guion de 5 minutos | `docs/demo.md` | Cada toque y lo que se dice, lista de comprobación, plan B, cómo grabar la demo y chuleta de respuestas |
| Presentación | [deck en claude.ai](https://claude.ai/artifact/Ca7BAJqMcmoAemJPCwq8Em) | 3 diapositivas: problema y ciclo, arquitectura y modelos, coste y privacidad |

## Cómo se hizo

1. **Contexto.** Se leyeron el enunciado (y cómo evalúan), `SPEC.md`, `docs/decisiones.md`, `api/README.md` y las fichas de los agentes del catálogo (`agents/segmentador.md`, `agents/banco-preguntas.md`).
2. **Script.** Envuelve `api/preparar-demo.mjs`, `api/preparar-estadisticas-demo.mjs` y `api/start.mjs`:
   - la base vive fuera del repo (por defecto `~/.local/state/480-academy/demo.sqlite`) y el script se niega si `API_DATABASE` apunta dentro;
   - las credenciales se piden sin mostrarlas o llegan por variables de entorno; si las dos cuentas ya existen, no las pide;
   - si la API ya escucha en el puerto, no arranca otra; `--desde-cero` se niega mientras esté arrancada.
3. **Guion.** Se ensayó el recorrido contra la API real (sin la app, que aún no tiene pantallas): login de la cuenta con avance, marcador en la 3.2 a los 96 s, test con un fallo en la primera pregunta, tutor y resumen. Los textos de los botones salen de los mockups y de los contratos: se ajustan cuando las pantallas lleguen a `main`.
4. **Chuleta.** Se generó del banco (`getTestSlots('3.2')` y `findSegment`) para no copiar respuestas a mano.
5. **Presentación.** Andrés eligió un deck en claude.ai y pasar el coste a euros.

## Decisiones y supuestos

- **Coste del catálogo en euros.** Tokens medidos en las fichas × precio oficial de Claude Opus 5.5 (4 $/M de entrada, 20 $/M de salida, 0,20 $/M de lectura de caché, 5–8 $/M de escritura en caché según la duración). Segmentador ≈ 9,5–11,2 $; banco ≈ 17,5–20,6 $; total ≈ 27–32 $ para 15 vídeos. Supuesto: 1 $ ≈ 0,90 €. Para 400 vídeos, ≈ 700 € una vez; entre 1.200 alumnos en un año, ≈ 0,05 € por alumno y mes. Incluye montar el pipeline, así que es un techo.
- **Tutor digital y resumen semanal:** modelo por definir. Solo se cita la cifra que ya está en SPEC §9 para una IA local (≈ 180 €/mes, ≈ 0,15 € por alumno).
- **Cómo se ve el móvil:** por decidir entre proyectar en directo o usar una grabación prehecha (la opción más segura, según Andrés).

## Límites

- No toca la app, los servicios ni la API.
- No escribe en `BITACORA.md`: lo reúne Andrés.
- Ninguna contraseña ni base de datos en el repo.

## Pendiente

- Ensayar el guion en el móvil cuando las pantallas estén en `main` y ajustar los nombres de los botones.
- Grabar la demo en el ensayo.
- Compartir el deck desde su menú «Compartir» para que lo vea el equipo.
