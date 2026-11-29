# Test de la lección · Issue #5

1. Usar `getTestSlots` en Lección para mostrar ocho preguntas y mantener la confirmación por vídeo en la 1.1.
2. Crear el servicio Test con una variante por clave, opciones barajadas y un intento en memoria que se pueda retomar al volver del tramo explicativo.
3. Guardar el intento terminado con `POST /intentos`. Enviar las opciones en el orden del catálogo y confirmar la lección con al menos seis aciertos en el resultado que devuelva la API.
4. Exponer `GET /intentos` como `assessments.listAttempts(studentId)` para Perfil y usar el historial para evitar la variante anterior de cada clave cuando sea posible.
5. Probar el recorrido en Node con el catálogo real y un transporte inyectado. La corrección y el recuento de fallos en SQLite dependen de la API de Cuentas.
