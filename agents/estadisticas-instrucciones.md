# Estadísticas · Issue #19

1. Partir de main con Cuentas integrada. Reutilizar sus recuentos SQLite y su corrección de intentos.
2. Crear una cola anónima en AsyncStorage con transporte inyectado. Enviar lotes que se puedan reintentar sin duplicar recuentos. Conectar las acciones de repaso y lección saltada con los servicios del test.
3. Añadir las rutas de eventos, estadísticas y panel. Validar las referencias con el catálogo y filtrar los grupos con menos de cinco eventos. Limitar la lectura al ordenador de la demo.
4. Preparar con un comando explícito los agregados de 1.200 alumnos simulados. Identificar la simulación en el panel y actualizar el ranking tras guardar un intento.
5. Comprobar el recorrido por HTTP y en navegador, y documentar el montaje para Expo. Abrir el PR a main y marcar en la issue los criterios comprobados.

Las estadísticas usan SQLite y el catálogo. El coste de inferencia es de 0 €.
