# Interfaz · Pulido del «feeling» · instrucciones

Rama `UI-pulido-feeling`, desde `main`. Agente: Claude Opus 5.5 en T3 Code. Solo toca `app/`; los servicios de `src/` no cambian.

## Criterio

- Partimos del mockup elegido (`agrupado-p480-22331131`), pero no es dogma: si un fallo del mockup empeora el uso, se mejora el diseño.
- Cinco pilares:
  1. Respuesta al tocar: muelle y vibración suave.
  2. Nada salta: los cambios se animan en menos de 300 ms y no empujan lo que está bajo el dedo.
  3. Velocidad percibida: siluetas de carga y arrastrar para actualizar.
  4. Una acción principal por pantalla, sin elementos falsos ni repetidos.
  5. Zona del pulgar: acciones abajo y zonas táctiles de al menos 44 px.
- Sin dependencias que no estén en Expo Go: `expo-haptics` y `expo-screen-orientation` sí lo están.

## Qué eligió Andrés

1. **Fallos visibles:**
   - las barritas de Shorts con 51 clips;
   - la cuenta atrás de Shorts, que se pueda cancelar;
   - el reloj congelado de Lección;
   - la corrección del test debajo de la pregunta;
   - la campana sin el punto;
   - Cursos con un solo curso.
2. **Simplificar:**
   - Lección con Shorts · Test · Tutor;
   - los dos tests unificados;
   - «Repasar mis fallos» en un toque;
   - preguntas sugeridas en el tutor;
   - Entrar con el ojo de la contraseña y el teclado encadenado;
   - Privacidad plegable.
3. **Movimiento y vibración:** en toda la app.
4. **Carga y ergonomía:**
   - siluetas de carga;
   - arrastrar para actualizar;
   - zonas táctiles;
   - el verde de las barras y los anillos más legible.
5. **Detalles técnicos:**
   - el aviso del `Avatar` en web;
   - el `lineHeight` de los textos;
   - el temporizador de `BarraVideo`.
6. **Añadido por Andrés:**
   - el lema de Entrar (formación en tecnología con certificado);
   - los avisos de privacidad solo en Perfil;
   - el % centrado en el anillo;
   - la barra de Shorts fina y sin punto;
   - volumen y pantalla completa en horizontal;
   - el teclado que tapaba el chat.

## Cómo se comprueba

- Las dos suites de pruebas y `npx expo export --platform android`.
- Capturas en el navegador a 390 × 844 contra una API temporal en otro puerto.
- En Expo Go: la vibración, el giro a horizontal y el teclado.
