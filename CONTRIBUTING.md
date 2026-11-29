# Acuerdos de trabajo

Las convenciones de código, commits, PR y bitácora, y las reglas para agentes de IA, están en [AGENTS.md](AGENTS.md).

## Roles

  Repartidos en la hoja de acuerdos del 23/11 ([foto](docs/img/hoja-acuerdos.jpg)). Además de su rol, cada uno trabaja en lo que haga falta.

  | Persona | Rol | Qué hace |
  | --- | --- | --- |
  | Andrés | Repositorio, IA y planificación | Crea y cuida el repositorio y da acceso al equipo. Diseñó la arquitectura y prepara el catálogo y el banco de preguntas con Claude. |
  | Sebastián | Frontend y contacto con el cliente | Reúne las dudas del equipo para las rondas con el cliente y apunta sus respuestas. Programa los servicios de las pantallas y la interfaz. |
  | Jose Manuel | IA, backend y bitácora | Apunta cada sesión en la bitácora: quién hace qué, qué problemas aparecen y qué se decide. Analizó el enunciado y las restricciones del cliente. |
  | Pedro | All-rounder | Ayuda a todos donde haga falta. Escribió los documentos Markdown de GitHub durante la sesión del lunes 23/11. |

## Ramas y pull requests

  Seguiremos un flujo basado en GitHub Flow adaptado a la velocidad del proyecto:
  - main siempre estable: Nadie sube código directamente a main. Esta rama contiene únicamente código funcional y listo para la demo.
  - Ramas por pieza: cada pantalla o pieza tiene su rama con su lógica, sus pruebas y un README con lo que llamará la interfaz. Las pruebas van en la misma rama que el código, para reducir conflictos al fusionar.
    - Ya fusionadas: Catalogo, Cursos, Inicio, Lección y Perfil.
    - Para la sesión 2: Cuentas, Test-de-la-lección, Shorts, Repaso-tests, Repaso-tutor, Estadisticas y User-interface.
  - La API va primero: Cuentas crea la carpeta `api/`, y Repaso-tutor y Estadisticas añaden sus rutas encima, así que Cuentas se fusiona antes.
  - Documentación en la rama Docs: los cambios que son solo de documentación van siempre en la rama Docs, que se pone al día con main antes de empezar. No se crea una rama nueva para cada cambio.
  - Las ramas no se borran al fusionarlas: son el registro de cómo hemos trabajado.
  - Primero la lógica, la interfaz al final: la interfaz va en la rama User-interface cuando la lógica está lista. Así el agente que programa la interfaz sabe exactamente a qué tiene que llamar.
  - Ramas que dependen de otra: se crean desde ella y se fusionan en orden (por ejemplo, Cursos → Inicio → Lección → Perfil).
  - Pull Requests: Para integrar una rama en main es obligatorio abrir un PR y que al menos otro miembro del equipo revise que no rompe la aplicación.
  - Agentes: las instrucciones de cada agente de IA que usemos se guardan en `agents/`.

## Cuándo damos algo por terminado

  Una tarea se considera terminada únicamente cuando cumple estos cuatro puntos:
  1. Funcionalidad completa: Cubre todos los criterios de aceptación previstos.
  2. Verificada: Pasa los tests automáticos/manuales sin errores y se ha comprobado su visualización en formato móvil.
  3. Integrada: El Pull Request ha sido revisado y fusionado en main.
  4. Registrada: Se ha actualizado la bitácora de trabajo con el avance y los posibles bloqueos resueltos.
