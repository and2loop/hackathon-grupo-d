# Resumen semanal para tutores · Issue #20

1. Partir de `Estadisticas` (PR #29, sin fusionar). Reutilizar `createStatisticsService(db).consultar(desde)`, que ya suma los recuentos, aplica el umbral de 5 y trae título y minuto del catálogo.
2. Crear `api/resumen.js` con `createSummaryService({ statistics, modelo })`. Toma los 3 tramos más fallados, añade el `resumen` del tramo desde el catálogo y los pasa al modelo. Al modelo **solo** le llegan: periodo y, por tramo, `lessonTitle`, `segmentTitle`, `minuto`, `cuenta` y `resumen`. Ni `studentId`, ni nombre, ni usuario, ni ids de alumno.
3. Añadir `api/modelo-resumen-demo.js` (extractivo, 0 €): compone el texto solo con lo que recibe y pega el `resumen` del tramo literal, para no inventar causas. Se inyecta igual que el tutor: `createApiServer(db, { modeloResumen })`; `null` deja la ruta sin modelo (`503 MODEL_NOT_DEFINED`).
4. Exponer `GET /resumen?desde=AAAA-MM-DD` con acceso local, igual que `/estadisticas`. Sin `desde`, el periodo son los últimos 7 días. Cachea el texto en memoria por periodo y recuentos, para no repetir llamadas al modelo.
5. Pintar el texto en el panel (`/panel`) con su periodo, pidiéndolo una vez al cargar y al cambiar de periodo, no en el sondeo de 2 s.
6. Pruebas en `tests/resumen`: entradas al modelo sin datos de alumnos, los 3 tramos con título y minuto, el `resumen` literal en el texto, umbral de 5, periodo por defecto, caché, modelo ausente/caído, acceso local y panel. Documentar en `api/README.md`, `docs/recursos.md`, `AGENTS.md` y `BITACORA.md`.

El resumen usa recuentos anónimos y el catálogo. Con el modelo de la demo el coste es 0 €; el modelo real, como el del tutor, está por definir (SPEC §7).
