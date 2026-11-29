# Issue #1 · Instrucciones para implementar Cuentas

**Responsable: Sebastián. Rama de implementación: `Cuentas`.** El entregable es la API de cuentas y progreso, los dos almacenes HTTP y las dos cuentas de demostración. Andrés se encarga de las pantallas y la barra en `User-interface`. El PR de Cuentas acredita únicamente los tres criterios de Sebastián y deja abierta la historia compartida. [Issue #1 y reparto](https://github.com/and2loop/hackathon-grupo-d/issues/1)

## 1. Preparar la rama y levantar la API

1. Actualiza las referencias del repositorio, trabaja en la rama existente `Cuentas` y ponla al día con `main`. Lee los contratos de [Cursos](../src/cursos/storage.js), [Perfil](../src/perfil/storage.js) y [las rutas de la API](../docs/recursos.md#api--api).
2. Empieza por el servidor Node en `api/`, el fichero persistente de SQLite con `node:sqlite` y las rutas de registro y login. Esa base es la que necesitan después el tutor y el panel. Sus rutas corresponden a otras historias. [Orden acordado en la issue](https://github.com/and2loop/hackathon-grupo-d/issues/1#issuecomment-7254217520)

## 2. Criterio 1 · Registrarme y entrar con mi cuenta

1. Implementa `POST /registro`. Recibe `{ usuario, contraseña, nombre }`, donde `nombre` es el nombre visible. La cuenta prescinde del correo. Asigna un `studentId` opaco y estable, garantiza que el usuario sea único y guarda la sal y el hash de la contraseña obtenido con `scrypt`.
2. Implementa `POST /login` con `{ usuario, contraseña }`. Verifica las credenciales y devuelve, como en el registro, `{ token, studentId, nombre }`. Un nuevo inicio de sesión debe recuperar la misma identidad.
3. En las rutas de progreso, perfil e intentos, identifica al alumno por el token de la cabecera `Authorization`. Rechaza peticiones sin token válido. Un identificador enviado por el cliente nunca autoriza a consultar o modificar datos de otra cuenta.

**Comprobación.** Registra un usuario con los tres campos y entra desde un cliente nuevo. Contrasta el `studentId` y el nombre de ambas respuestas. Prueba un usuario duplicado y una contraseña incorrecta. Comprueba que ambos se rechazan y que la contraseña original no se almacena en SQLite.

## 3. Criterio 2 · Recuperar el progreso desde otro móvil

| Recurso de la API | Contrato que debe conservar |
| --- | --- |
| `GET` y `PUT /progreso/:courseId` | Lee o guarda el `CourseProgress` completo del alumno y curso. Incluye `completedLessonIds`, `resumeLessonId` y `positions`, con los marcadores de vídeo y shorts. La lectura previa a la inscripción devuelve `null`. |
| `GET`, `PUT` y `DELETE /perfil` | Lee, guarda o borra únicamente los ajustes del alumno. El borrado conserva la cuenta, el progreso y los intentos. |

1. Implementa `createHttpProgressStore(enviar)` con `read(studentId, courseId)` y `update(studentId, courseId, change)`. Implementa `createHttpProfileStore(enviar)` con `read(studentId)`, `update(studentId, change)` y `remove(studentId)`. Inyecta el transporte autenticado de la sesión. Conserva las firmas que ya utilizan los servicios.
2. En cada `update`, lee el registro de la API, aplica `change` en el cliente, escribe el resultado si cambió y devuelve el registro resultante. Serializa el ciclo completo por clave como en los almacenes existentes. En Perfil, ordena también el borrado. Si faltan ajustes, `read` devuelve `{ localDisplayName: null, notificationsEnabled: false }`. `remove` indica con un booleano si había ajustes que borrar.
3. Para comprobar la integración, crea Cursos con el almacén HTTP y comparte esa instancia con Inicio, Lección y Perfil. Inyecta también el almacén HTTP de Perfil. Usa las operaciones públicas existentes para inscribir, guardar y continuar. [Montaje de servicios](../docs/recursos.md#montar-los-servicios)

**Comprobación entre dos clientes independientes.** En A, entra, inscríbete en `java-desde-0` y guarda una lección y un segundo conocidos. En B, crea servicios nuevos sin compartir almacenamiento local, entra con la misma cuenta y llama a `home.continueCourse`. Debe devolver el mismo curso, lección y segundo. Reabre la API sobre el mismo fichero SQLite y repite la lectura. Entra después con otro alumno y verifica que su progreso, ajustes e intentos son independientes. Comprueba también que borrar los ajustes de A dos veces devuelve primero `true` y luego `false` si A tenía ajustes guardados.

## 4. Criterio 3 · Preparar una cuenta a mitad del curso con fallos y otra nueva

1. Implementa `POST /intentos` con el formato acordado por Andrés. Recibe `{ kind, lessonId, entry, answers: [{ questionId, chosen }] }`. Cada `chosen` es el índice en el orden original del catálogo. Corrige en la API con `findQuestion` de `src/data/catalog.js`. Si este helper del PR #24 aún no está en la base de `Cuentas`, avanza con registro, progreso y perfil e integra la corrección cuando esté disponible en `main`. El banco y sus helpers se entregan en ese PR. [Aclaración sobre intentos](https://github.com/and2loop/hackathon-grupo-d/issues/1#issuecomment-7255152012)
2. Guarda y devuelve el intento finalizado con `id`, `studentId` del token, `status: 'finalized'`, `kind` (`'lesson'` o `'review'`), `lessonId`, `entry`, `createdAt` en formato ISO, `correctAnswers`, `evaluatedAnswers` y `answers: [{ questionId, chosen, correct }]`. Para un test de lección, `entry` es `'before_video'` o `'after_video'`. Para un repaso, `lessonId` y `entry` son `null`. Guarda las referencias a las preguntas. El texto y las opciones siguen en el catálogo.
3. En la misma transacción que el intento, suma un `fallo` por respuesta incorrecta al recuento del día, lección y tramo de esa pregunta. Usa una tabla separada para los recuentos anónimos, sin identificador de alumno, dispositivo ni hora exacta. Implementa `GET /intentos` para devolver los intentos del alumno, del más reciente al más antiguo, con filtro opcional `?lessonId=`. Así Perfil puede consumir la respuesta directamente. [Contrato de intentos](../docs/recursos.md#intentos--un-solo-formato)
4. Prepara ambas cuentas en SQLite con un procedimiento repetible. Para la cuenta a mitad de curso, usa lecciones reales completadas, un marcador en una lección pendiente hacia la mitad del temario y un intento con respuestas incorrectas de preguntas reales. Para la cuenta nueva, crea solo la cuenta. Repetir la preparación debe conservar el avance posterior y evitar duplicar cuentas, intentos o fallos.

**Comprobación de la demo.** Entra con cada cuenta desde un cliente limpio. Para la primera, consulta el temario, la continuación y `GET /intentos`. Deben verse el avance parcial, el marcador previsto y al menos una respuesta que el catálogo confirme como incorrecta. Verifica el total de aciertos y el incremento del tramo correspondiente en SQLite. Para la segunda, comprueba que las listas de cursos e intentos están vacías y que no tiene continuación. Repite la preparación y comprueba los mismos recuentos.

## Entrega y evidencias

- Añade pruebas de Node para las tres comprobaciones. Usa SQLite temporal y un transporte inyectado para que sean reproducibles sin servicios externos. Ejecuta desde la raíz:

  ```sh
  node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
  ```

- En el README de la API deja los comandos reales de arranque, preparación de las cuentas de demo y pruebas, además del contrato de las rutas. Actualiza el índice de funciones y registra los resultados en la bitácora. [Índice de recursos](../docs/recursos.md) · [Bitácora](../BITACORA.md)
- En el PR de `Cuentas` a `main`, vincula la issue #1 y presenta una evidencia por criterio. Distingue la prueba con dos clientes independientes de cualquier comprobación efectivamente realizada en teléfonos. La aceptación de las pantallas corresponde a Andrés.

## Continuación del PR #26 · 29/11/2026

- Integrar el banco y Test de `origin/main` en `Cuentas`. Conservar las entradas de bitácora y los contratos de ambas ramas.
- Reproducir el aviso de Privacidad con los dos tipos de almacén y corregirlo. Antes de implementar Intentos, repetir la suite completa y comprobar registro, acceso, ajustes y el 404 esperado por HTTP local con SQLite temporal.
- Añadir el historial privado y los recuentos diarios en tablas separadas. Validar la entrega completa contra el catálogo y guardar intento y fallos en una transacción. Comprobar Test, Perfil y los reintentos de confirmación del progreso.
- Preparar ambas cuentas con credenciales aportadas al ejecutar el comando. Hacer recuperable la preparación y conservar el avance posterior. Repetir el comando y consultar ambas cuentas desde clientes limpios tras reiniciar la API.
- Documentar contratos y evidencias en el PR #26, vincular la issue #1 y solicitar revisión. Andrés coordina la comprobación en Expo Go con la interfaz.

**Comprobación previa a Intentos.** Node 22.23.1. La fusión `dde8a9c` de `7cb20ea` (Cuentas) y `c994e7d` (main) pasó 51/51 casos. Con la corrección de Privacidad pasaron 52/52, con cero omitidos. El aviso mostró SQLite y la API de 480 Academy con HTTP, y AsyncStorage y el dispositivo con los almacenes locales. Se verificaron scrypt, el rechazo de la sesión caducada, la continuidad de vídeo y short tras reabrir SQLite y una relectura tras recibir 412. Con `api/start.mjs` y una base temporal, el registro respondió 201, el acceso 200 con la misma identidad y la escritura y lectura de ajustes respondieron 200 entre dos sesiones. `GET /intentos` autenticado devolvió 404 y `NOT_FOUND` antes de crear la ruta.
