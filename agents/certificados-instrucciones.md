# Certificados de curso y verificación por la empresa

Plan de implementación del 30/11/2026. La nueva petición de 480 amplía el alcance de [SPEC §11](../SPEC.md#11-alcance-para-el-3011). El empleado podrá obtener una credencial de un curso terminado y un administrador autorizado de su empresa podrá comprobar, desde un navegador, quién la emitió, a quién pertenece y si sigue vigente.

## Punto de partida

| Hallazgo en la base `6ed0118` | Consecuencia para la implementación |
| --- | --- |
| [Perfil](../src/perfil/index.js) ya admite `certificates.listIssuedCertificates(studentId)`. Su lista pública conserva `id`, `title` e `issuedAt`. | Reutilizar `profile.getCertificates` para listar y usar el ID del certificado para abrir el detalle privado. |
| [El montaje de servicios](../app/src/servicios.js) ya tiene transporte de sesión. [La pantalla de Perfil](../app/src/app/(tabs)/perfil.js) filtra las secciones según su disponibilidad y su ruta. | Inyectar el proveedor en el montaje y añadir la ruta y la fila «Certificados» en Perfil. |
| [La API de progreso](../api/almacenamiento.js) acepta la lista de lecciones completadas enviada por el móvil. [La API de intentos](../api/intentos.js) corrige las ocho claves del test con el catálogo y guarda el resultado por alumno y lección. | La emisión debe contrastar el progreso con los aprobados guardados en SQLite. |
| [Cuentas y sesiones](../api/base-de-datos.js) identifican alumnos. El [panel existente](../api/README.md) es local y usa recuentos anónimos. | Hace falta un permiso empresarial y un vínculo entre cuenta y empresa. El verificador se sirve por una ruta propia. |

## Recorrido que debe funcionar

1. El empleado termina Java y abre **Perfil → Certificados**. Si cumple los requisitos, pulsa **Obtener certificado**. Puede cerrar la app, volver a entrar y recuperar la misma credencial. La pantalla muestra emisor, nombre del titular al emitir, curso, fecha y código para compartir.
2. El empleado comparte el código. El administrador abre **Verificar certificado** en el dominio oficial de 480, inicia sesión e introduce ese código. La API comprueba su permiso y la vinculación vigente del titular a su empresa. Devuelve la ficha oficial y el estado «Vigente» o «Revocado». El administrador coteja titular, curso y fecha con el documento presentado.
3. Si alguien modifica una captura, los datos oficiales permiten detectar la discrepancia. Un código inventado, de otra empresa o de un empleado desvinculado recibe la misma respuesta «Certificado no disponible». Un fallo de conexión muestra «No se ha podido verificar» y permite reintentar. La autenticidad se comprueba en línea en el registro de 480.

## Entregas y dependencias

| Orden | Trabajo | Criterio para pasar a la entrega siguiente |
| --- | --- | --- |
| 1. Regla de emisión | Crear un servicio de certificados en la API. Resolver las lecciones exigidas desde [el catálogo](../src/data/catalog.js). Para la edición actual de Java, exigir inscripción, las 15 lecciones confirmadas y, en cada una de las 14 con banco, un intento propio de tipo `lesson` con ocho respuestas evaluadas y al menos seis aciertos. Tanto el aprobado previo al vídeo como el posterior cuentan. | Con 5/8 o un repaso perfecto sigue faltando esa lección. Un aprobado anterior se conserva aunque el empleado suspenda después. Para la 1.1 se acepta la confirmación del alumno al terminar el vídeo, que es la evidencia disponible. |
| 2. Registro y API del alumno | Añadir una migración aditiva en la SQLite existente. Guardar ID, titular interno, curso y edición, nombre y título al emitir, fecha UTC, código aleatorio único de al menos 128 bits y estado. En una transacción, comprobar los requisitos e insertar una sola credencial por titular, curso y edición. Usar el nombre de la cuenta en el servidor. | Dos solicitudes simultáneas o un reintento tras perder conexión recuperan el mismo ID, fecha y código. Una credencial revocada conserva su estado al repetir la solicitud. |
| 3. Acceso empresarial | 480 da de alta empresas, asigna administradores a cuentas y vincula empleados a partir de la relación de personal confirmada por la empresa. Para el primer despliegue basta una herramienta interna de alta y baja operada por 480. Guardar las asignaciones en tablas propias. Reutilizar la sesión de Cuentas y consultar los permisos activos en cada verificación. | Un administrador autorizado verifica el certificado de su empleado. Una cuenta de alumno, un administrador dado de baja o uno de otra empresa carecen de acceso. El alta ordinaria de una cuenta no concede el rol. |
| 4. Perfil y verificador web | Crear el adaptador HTTP en `src/certificados/`, su README de contrato y pruebas en `tests/certificados/`. Conectar Perfil y añadir lista, obtención, detalle y acción de compartir código con las piezas móviles existentes. Servir formulario y resultado web desde la API en un origen HTTPS oficial accesible para la empresa. | El empleado recupera la credencial en Expo Go y el administrador puede verificarla desde otro dispositivo sin instalar la app. La interfaz distingue lista vacía, curso pendiente, servicio no disponible y error recuperable. |

**Emisión de cursos ya terminados.** Aplicar la misma comprobación cuando el empleado pulse «Obtener». Si falta un aprobado histórico, mostrarle qué lección necesita acreditar. La fecha será la de emisión efectiva. La edición del curso fija los requisitos aplicados y conserva el significado de un certificado ante cambios futuros del temario.

**Identidad y vigencia.** El nombre visible actual procede del registro del alumno. Para la verificación laboral, 480 y la empresa deben validar la correspondencia cuenta–empleado y el nombre que figurará en la credencial. Dos personas con el mismo nombre se distinguen por su cuenta vinculada. Si el nombre acreditado requiere corrección, el emisor revoca la credencial y registra una sustitución con otro código, enlazada a la anterior. La restricción de unicidad debe permitir una sola credencial vigente por edición y conservar el historial de sustituciones. Solo el emisor puede revocar o sustituir mediante la herramienta interna. Una baja laboral retira el acceso de esa empresa y conserva el certificado del empleado.

## Contratos propuestos

| Operación | Acceso y respuesta |
| --- | --- |
| `POST /certificados` con `{ courseId }` | Alumno de la sesión. `201` al emitir, `200` si ya existe y `409 COURSE_INCOMPLETE` con las lecciones pendientes si faltan pruebas. La app ofrece la acción desde los cursos terminados y vuelve a consultar la lista tras emitir. |
| `GET /certificados` y `GET /certificados/:id` | Alumno de la sesión. La lista respeta el contrato de Perfil. El detalle propio añade emisor, nombre acreditado, edición, estado y código. Un ID ajeno devuelve `404`. |
| `GET /empresa/verificar` y `POST /empresa/verificaciones` con `{ codigo }` | Formulario y consulta del administrador. Sin sesión, solicitar acceso. Sin rol, `403`. Con rol, acotar la búsqueda a su empresa. Devolver emisor, nombre acreditado, curso, fecha y estado para un código autorizado. Usar `404` con mensaje uniforme para códigos desconocidos o fuera de su ámbito. |

El servidor obtiene el titular y los permisos de la sesión. El código viaja en el cuerpo de la consulta. Evitar que códigos, nombres o sesiones queden en URL, registros de acceso o cachés compartidas. Aplicar límite de consultas y `Cache-Control: no-store` al detalle y al resultado. En «Mis datos y privacidad» indicar qué ve el administrador, cómo se solicita una corrección y quién gestiona la conservación. Acordar con 480 antes del despliegue el responsable de validar identidades, el plazo de conservación y el dominio del verificador. Las consultas de certificados quedan fuera de los recuentos anónimos y del tutor digital. Coste de inferencia adicional previsto: 0 €.

## Integración con el trabajo del equipo

- La rama de este plan es `codex/plan-certificados-empresa`, creada desde `origin/main` en `6ed0118`. En ese corte las puntas remotas de Cuentas, Test y UI-Perfil ya estaban integradas. Hay otro directorio de trabajo local para `codex/certificados`. Comparar sus cambios y acordar qué rama lleva cada entrega antes de programar para evitar dos emisores.
- Desarrollar las reglas, la migración, las rutas y sus pruebas antes de conectar las pantallas. Encapsular la lógica en archivos nuevos. Coordinar con Cuentas los puntos compartidos en `api/base-de-datos.js` y `api/server.js`, y con Interfaz los cambios en `app/src/servicios.js` y Perfil. Una sola persona integra cada punto compartido.
- Antes de pedir revisión, actualizar referencias de Git y comparar con la nueva punta de `origin/main`. Incorporar avances del equipo en la rama de la funcionalidad. Si se separan API e interfaz en dos PR, declarar su dependencia y fusionar la API primero. Otra persona revisa cada PR.
- En el PR funcional, actualizar SPEC §11, decisiones, mockups de Perfil, recursos, privacidad, contratos y bitácora. Registrar la nueva petición junto al acuerdo anterior y añadir la nueva carpeta a la orden de pruebas de la suite general.

## Pruebas de aceptación

- **Regla.** Cubrir inscripción ausente, progreso del móvil completo sin aprobados, 1.1 pendiente, falta de un único aprobado, repaso, 5/8, 6/8 y curso histórico con pruebas suficientes. Probar que cambiar la edición del catálogo conserva la ficha emitida.
- **Persistencia.** Usar SQLite temporal con datos previos. Probar migración repetida, solicitudes simultáneas, reinicio de la API, reintento tras emisión, revocación y sustitución. El código antiguo debe seguir indicando «Revocado».
- **Permisos y privacidad.** Preparar dos empresas con administradores distintos y empleados homónimos. Verificar acceso propio, código de otra empresa, código desconocido, baja de empleado, retirada del rol con la sesión abierta y acceso al detalle con otra cuenta. Comprobar los campos devueltos y la ausencia de datos personales en analítica.
- **Recorrido en dispositivos.** Con una cuenta de prueba a una lección de terminar, aprobar, obtener el certificado y compartirlo en Expo Go con conexión móvil. Verificarlo en otro navegador, cotejar una copia alterada y repetir tras revocarlo. Simular pérdida de conexión y cambio de sesión. Conservar en el PR los resultados de ambas suites de [AGENTS.md](../AGENTS.md) y los de este recorrido.

## Ampliación · Nombre completo, finalización y firma

1. Mostrar el nombre y los apellidos acreditados y conservar el título del curso. Añadir una fecha de finalización UTC que la API registre al cumplirse por primera vez todos los requisitos. Mantener la fecha de emisión como dato distinto. Una finalización anterior sin fecha verificable queda sin fecha registrada.
2. Generar un par Ed25519 por certificado. La API de 480, que es el emisor, cifra la clave privada antes de guardarla en SQLite. Entregar la pública al titular en el detalle y combinarla con el código para que el titular pueda compartirla. El registro guarda la huella de la pública y la firma.
3. En el verificador empresarial, exigir el código y la clave pública compartidos por el titular, contrastar la huella y validar la firma de los datos de la ficha. Consultar en línea la vigencia y los permisos. Incorporar los certificados anteriores cuando el titular vuelva a abrir su ficha.
4. Comprobar fecha de finalización, recuperación, sustitución, rechazo de una clave ajena o datos alterados y acceso empresarial. Actualizar Perfil, privacidad, los contratos y la bitácora.
