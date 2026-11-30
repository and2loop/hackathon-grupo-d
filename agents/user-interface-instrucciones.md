# Interfaz Expo · plan y reparto en hilos

Plan de la interfaz de la app (issue #1). Lo preparó Andrés con Claude Code (Claude Opus 5.5) el 30/11, antes de la sesión 2.

## Base común (rama `User-interface`)

Una sola pieza, hecha antes que las pantallas para que los hilos no choquen:

- Proyecto Expo SDK 58 en `app/`, con Expo Router y la barra inferior: Inicio, Cursos, Repaso y Perfil.
- `src/sesion.js`: entrar, registrarse y salir. El token se guarda en el móvil.
- `src/servicios.js`: monta todos los servicios de `../src` con el transporte de la sesión. Hay una sola instancia de Cursos, y la analítica va sin token.
- `src/navegacion.js`: rutas y parámetros, con las funciones para abrir cada pantalla.
- Componentes comunes: `Pantalla`, `Boton`, `Grupo`/`Fila`, `Cargando`, `ErrorConReintento`, `VideoYouTube` y `useCarga`.
- La pantalla de entrar funciona. Las demás quedan como marcadores «en construcción».

Comprobado con `npx expo export` (Android y web). El montaje de los servicios se probó en Node contra la API real: registro, inscripción, ficha, test, shorts, tutor, Perfil, Repaso y analítica.

## Hilos en paralelo

Cada hilo parte de `main` con la base fusionada, trabaja en su rama y solo toca sus ficheros. Lo que depende entre sí va en el mismo hilo.

| Hilo | Rama | Ficheros | Por qué va junto |
| --- | --- | --- | --- |
| Inicio y Cursos | `UI-Inicio-Cursos` | `src/app/(tabs)/index.js`, `src/app/(tabs)/cursos.js` | Las dos muestran el avance y abren Lección |
| Lección y Test | `UI-Leccion-Test` | `src/app/leccion/[lessonId].js`, `src/app/test/[lessonId].js` | El test sale de la lección, y cada fallo vuelve al vídeo con la sesión del test abierta |
| Shorts | `UI-Shorts` | `src/app/shorts.js` | Solo abre Lección y el tutor por las rutas comunes |
| Repaso y tutor digital | `UI-Repaso` | `src/app/(tabs)/repaso.js`, `src/app/tutor.js` | La pestaña Repaso tiene dos partes: tests y tutor |
| Perfil | `UI-Perfil` | `src/app/(tabs)/perfil.js` | Independiente |
| Demo y presentación | `Demo` | `docs/demo.md`, scripts de arranque y diapositivas | No toca la app |

Los ficheros compartidos (`sesion.js`, `servicios.js`, `navegacion.js`, `tema.js`, `componentes/` y `_layout.js`) solo se cambian preguntando antes. Los componentes propios de una pantalla van en `src/componentes/<pantalla>/`.

## Cómo se trabaja en cada hilo

1. Leer `app/AGENTS.md`, `app/README.md`, el contrato del servicio (`src/<módulo>/README.md`) y el mockup de su pantalla.
2. Las dudas de producto se preguntan a Andrés. Si son de interfaz, con una captura de `npx expo start --web` o un mockup.
3. Comprobar con `npx expo export --platform android` y las pruebas de Node, que no deben romperse.
4. PR a `main` con el formato de AGENTS.md. Sin entrada en `BITACORA.md`: la reúne Andrés al final, para que los hilos no choquen.
