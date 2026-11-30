# Test de la lección · Issue #5

1. Usar `getTestSlots` en Lección para mostrar ocho preguntas y mantener la confirmación por vídeo en la 1.1.
2. Crear el servicio Test con una variante por clave, opciones barajadas y un intento en memoria que se pueda retomar al volver del tramo explicativo.
3. Guardar el intento terminado con `POST /intentos`. Enviar las opciones en el orden del catálogo y confirmar la lección con al menos seis aciertos en el resultado que devuelva la API.
4. Exponer `GET /intentos` como `assessments.listAttempts(studentId)` para Perfil y usar el historial para evitar la variante anterior de cada clave cuando sea posible.
5. Probar el recorrido en Node con el catálogo real y un transporte inyectado. La corrección y el recuento de fallos en SQLite dependen de la API de Cuentas.

## Integrar el transporte HTTP de Cuentas

1. Reproducir en el PR #24 el GET 200 con `body: []`. La lista que recibe Test debe ser `[]`.
2. Leer el estado y extraer `body` dentro de `createHttpAttempts`. Conservar el código y el mensaje de error de la API. El adaptador debe funcionar en la rama de Test.
3. Compartir el adaptador con Perfil y simular respuestas HTTP 200, 201 y 401. Verificar la suite de Test y repetirla en una copia temporal junto a Cuentas.

## Completar la integración del issue #5

1. Actualizar `Test-de-la-lección` con `main`, que ya contiene la API de intentos y su recuento anónimo.
2. Verificar con los servicios y SQLite el flujo desde el fin del vídeo, la consulta del tramo, la recuperación del intento y su guardado y lectura desde Perfil.
