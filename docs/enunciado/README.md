# Enunciado del reto y paquete de diseño

Material que nos dio el cliente (480 Academy) y la organización (Learn by dō). Está aquí en texto para poder buscarlo y para que los agentes lo lean sin abrir el PDF.

| Fichero | Qué es |
|---|---|
| [enunciado-reto-480.pdf](enunciado-reto-480.pdf) | Enunciado completo del reto (3 páginas) |
| [paquete-diseno-hoja1.jpg](paquete-diseno-hoja1.jpg) | Hoja 1 del paquete de diseño: qué va en `SPEC.md` y en `docs/decisiones.md` |
| [paquete-diseno-hoja2.jpg](paquete-diseno-hoja2.jpg) | Hoja 2: backlog en Issues, `CONTRIBUTING.md`, `BITACORA.md`, presentación del diseño y evaluación |
| [../img/hoja-acuerdos.jpg](../img/hoja-acuerdos.jpg) | Hoja de acuerdos del equipo (roles y preguntas al cliente) |
| [../mockups/](../mockups/) | Mockups de las pantallas |

## El cliente

480 Academy es una academia online de formación profesional y tecnológica: más de 1.200 alumnos activos y unos 400 vídeos de 5 a 25 minutos. Busca un socio de desarrollo.

### Sus cuatro problemas

1. **Los alumnos se saltan los vídeos.** Solo se ven completos el 38 %. Muchos van directos al examen final.
2. **Los itinerarios son iguales para todos.** Quien ya sabe ve lo que domina y pierde interés; quien empieza de cero se pierde en el tercer módulo.
3. **No saben si el alumno aprende.** Solo miden si ha pulsado play y si ha aprobado el examen final.
4. **Prometen un acompañamiento que no dan.** 6 tutores para 1.200 alumnos.

Dato extra: el 71 % del tráfico llega desde el móvil.

### Lo que piden

Un prototipo funcional que mejore cómo aprenden los alumnos con el catálogo que ya tienen, que sirva de base para producción. Tres condiciones:

1. **Funciona en el móvil.** Mobile-first, usable con una mano, carga razonable en 4G. Vale web responsive o PWA; no hace falta app nativa.
2. **La IA es una pieza central.** Decidir qué hace y justificarlo. Esperan algo más que añadir un chatbot.
3. **Al menos una idea original que no hayan pedido**, que mejore la experiencia del alumno o el trabajo de los tutores, explicando por qué.

### Lo que no quieren

Una plataforma de gestión de vídeo (no hay que subir, procesar ni analizar vídeos) ni un panel de administración para cargar contenido. **El catálogo se da por cargado, a mano o con un fichero de configuración**; el esfuerzo va a la experiencia del alumno.

### Condiciones

- **Contenido.** Sin acceso al catálogo real: muestra de 10 a 15 vídeos de un único curso (placeholder o YouTube sobre un mismo tema). Tienen transcripciones del 30 % del catálogo; si generamos o aprovechamos transcripciones, contar cómo.
- **Integración.** Su plataforma no tiene API pública. El prototipo puede ser independiente, pero valoran que esté pensado para integrarse después.
- **Uso de IA.** Explicar qué modelos, para qué tareas y por qué esos.
- **Privacidad.** Hay alumnos menores de 18 años y están sujetos al RGPD. Ningún dato personal identificable debe llegar a servicios de IA sin un tratamiento claro y justificado. Explicar cómo se controla.
- **Coste.** Estimación del coste de IA por alumno y mes, con hipótesis y cómo reducirlo. Prefieren un número honesto a algo que no puedan pagar con 1.200 alumnos.
- **Idioma.** Toda la experiencia en español.

Son un cliente real: **durante el reto puede haber cambios.** Si vemos una limitación que no han contemplado, hay que decírsela.

## Calendario

| Cuándo | Qué |
|---|---|
| Lunes 23/11, 10:00–14:00 | Sesión 1: conocer el caso, preguntar al cliente y diseñar (parte a mano). A las 13:10, presentación del diseño en 5 min + 2 min de preguntas. |
| 24–29/11 | Semana intermedia, opcional. |
| Lunes 30/11, 10:00–14:00 | Sesión 2: construir el prototipo, cerrar entregables y hacer la demo. |

Lugar: Salón de Actos Aula Magna (TD0301CC).

## Entregables

1. **Repositorio en GitHub** con el código y las instrucciones de los agentes que usemos (HTML o Markdown): qué hace cada agente, con qué instrucciones y con qué límites.
2. **Bitácora de trabajo:** sesiones, cómo nos coordinamos y repartimos tareas, problemas y cómo los resolvimos.
3. **Presentación muy breve** (2–3 diapositivas): qué harness y qué modelos usamos, la arquitectura y las tecnologías.
4. **Demo en directo de 5 minutos**, de punta a punta y, si se puede, desde un teléfono. Después, 2 minutos de preguntas.

**El repositorio y la bitácora tienen que estar al día al empezar la segunda sesión.**

## Paquete de diseño (hojas 1 y 2)

Al final de la sesión 1 todo esto tenía que estar en el repositorio. Es lo que se construye el 30/11.

### En `SPEC.md`

1. **El alumno y su problema.** Para quién es y qué le pasa hoy (máximo 3 líneas).
2. **Flujo del alumno.** Foto del boceto y una línea por pantalla.
3. **Respuesta a los problemas.** Qué hace la solución ante cada uno de los cuatro problemas.
4. **Historias de usuario.** Entre 5 y 8, con prioridad (imprescindible / deseable / fuera) y criterios de aceptación. Columnas: Como… · Quiero… · Para… · Prioridad · Criterios de aceptación.
5. **Arquitectura.** Foto del diagrama en papel y una explicación breve de cada pieza.
6. **Modelo de datos y flujo hacia la IA.** Entidades principales, qué datos del alumno salen hacia la IA y cómo se tratan para cumplir la privacidad.
7. **Agentes de IA.** Tabla: Agente · Qué hace · Modelo y por qué · Entrada · Salida · Límites.
8. **Contenido.** Curso elegido, los 10–15 vídeos y de dónde salen el texto y las transcripciones.
9. **Coste.** Coste de IA por alumno y mes, hipótesis y cómo reducirlo.
10. **Idea original.** Qué es y por qué mejora la experiencia del alumno o el trabajo de los tutores.
11. **Alcance para el 30/11.** Qué entra y qué no, y por qué.

### En `docs/decisiones.md`

Tres decisiones, de unas 5 líneas cada una: qué se decidió, qué alternativas había y por qué esta.

1. Stack tecnológico.
2. Modelo y proveedor de IA.
3. La decisión de producto que más condiciona la solución.

### En GitHub Issues o Projects

El backlog para el 30/11: cada historia de usuario como issue, **con persona asignada y estimación**.

### En `CONTRIBUTING.md`

Acuerdos de trabajo: roles, cómo se usan ramas y pull requests, y cuándo se da algo por terminado.

### En `BITACORA.md`

Primera entrada: sesión del 23/11, quién ha hecho qué y qué problemas hubo.

## Cómo evalúan

Seis criterios con el mismo peso:

1. El valor para el alumno de 480 Academy.
2. La calidad técnica y la claridad de la arquitectura.
3. El uso responsable de la IA: privacidad y costes justificados.
4. Originalidad y creatividad.
5. La demo y el proceso que recoge la bitácora.
6. Cómo reaccionamos ante los cambios.
