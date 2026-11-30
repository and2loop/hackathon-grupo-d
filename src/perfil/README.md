# Integración de Perfil · 480 Academy

Perfil entrega la cabecera, las tres métricas y los cuatro accesos de «Perfil 1 · Resumen», en la variante «Agrupado → 480 original». La interfaz usa el alumno activo y los valores que devuelve el servicio. [Mockup seleccionado](https://claude.ai/artifact/U7qEFrDVgwTTJ3QfKKnrkb#agrupado-p480-22331131)

## Crear el servicio en Expo Go

Usa la dependencia AsyncStorage del proyecto Expo. En el punto donde se crean los servicios, comparte el mismo objeto AsyncStorage y una sola instancia de Cursos entre Inicio, Lección y Perfil. [Configuración de AsyncStorage](../cursos/README.md)

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStorageProgressStore, createCoursesService } from './src/cursos/index.js';
import { createHomeService } from './src/inicio/index.js';
import { createLessonService } from './src/leccion/index.js';
import { createAsyncStorageProfileStore, createProfileService } from './src/perfil/index.js';

export const courses = createCoursesService(createAsyncStorageProgressStore(AsyncStorage));
export const home = createHomeService(courses);
export const lesson = createLessonService(courses);
export const profile = createProfileService({
  courses,
  profileStore: createAsyncStorageProfileStore(AsyncStorage),
});
```

Pasa el mismo `studentId` opaco de la sesión a todas las operaciones. En la demo usa un ID local estable y distinto por alumno, también al reabrir la app. El nombre visible se puede cambiar sin cambiar el ID.

1. Al abrir «Perfil» desde la barra inferior, llama a `profile.getProfile(studentId)`. Vuelve a llamar al recuperar el foco tras Lección o tras guardar un ajuste. Espera a que termine el guardado antes de refrescar. Si cambia la sesión mientras hay una consulta en curso, descarta la respuesta anterior.
2. Usa `identity.displayName`, `identity.initials` y, si está presente, `identity.joinedAt` en la cabecera. `joinedAt` es una fecha de calendario `AAAA-MM-DD`. Para «Desde septiembre», usa el mes de esa fecha sin convertirla a una hora local. Cuando falta la fecha, omite la antigüedad.
3. Muestra `summary.courses`, `summary.completedLessons` y `summary.accuracy.percentage` directamente. Para `percentage: null`, muestra «—» y el mensaje correspondiente. Para `percentage: 0`, muestra «0 %». Los cursos terminados cuentan junto a los activos. Los segundos de vídeo y los clips quedan en sus marcadores hasta la confirmación de Lección.
4. Presenta `sections` en el orden recibido. Usa el `id` de cada entrada para abrir el detalle. La interfaz muestra «Certificados» cuando se inyecta el proveedor. El detalle de esa sección distingue la lista vacía, el servicio no disponible y el error de consulta.

## Consultas y acciones

| Método en `profile` | Para la pantalla |
| --- | --- |
| `getProfile(studentId)` | Devuelve `{ identity, summary, sections }`. Consulta Cursos una vez y cuenta cada inscripción por `courseId`. Si el ID aparece en las dos listas de Cursos, prevalece el resumen de la lista de terminados. |
| `getCertificates(studentId)` | Devuelve `{ status, items, message, code? }`. Cada elemento trae `id`, `title` y, si se conoce, `issuedAt` en formato `AAAA-MM-DD`. |
| `getPrivacy(studentId)` | Devuelve `{ data, deletionScopes, preserved, ai }`. Cada fila de `data` trae `id`, `type`, `status`, `purpose`, `storage`, `recipients` y `deletion`. `deletionScopes` indica el alcance disponible antes de confirmar. |
| `deletePrivacyData(studentId, scopes)` | Envía los IDs confirmados de `deletionScopes`, por ejemplo `['profile']`. Devuelve `{ status, results }` con el resultado por alcance. |
| `getNotifications(studentId)` | Devuelve `{ enabled, delivery }`. `enabled` vale `false` por defecto. `delivery` trae `status: 'unavailable'` y un mensaje sobre el envío en la demo. |
| `setNotifications(studentId, enabled)` | Acepta un booleano y devuelve la preferencia guardada con la misma forma que la consulta. La integración móvil gestiona los permisos del sistema y la entrega. |
| `getAccountSettings(studentId)` | Devuelve `{ identity, canEditDisplayName, accountMessage }`. La sesión conectada suministra el nombre y gestiona la cuenta del centro. |
| `setDisplayName(studentId, name)` | Guarda un nombre local de texto, recorta sus espacios exteriores y devuelve la identidad visible con las iniciales actualizadas. Usa la inicial de la primera y última palabra, o una sola para un nombre de una palabra. |
| `resetDisplayName(studentId)` | Restablece «Alumno» como nombre visible local y devuelve su identidad. Conserva la preferencia de avisos. |

En «Mis datos y privacidad», lee las descripciones de los alcances disponibles y `preserved` para preparar la confirmación. Para la demo, confirma solo `['profile']`. Con borrado en Tutor, puedes confirmar `['tutor']` o `['profile', 'tutor']`. Cada resultado trae `scope`, `status` y `message`, más `code` cuando hay un error. `deleted` confirma un borrado, `empty` indica que ya estaba vacío y `unavailable` explica la capacidad ausente. El estado global es `success` cuando todos los alcances se borraron o ya estaban vacíos, `partial` cuando algunos se resolvieron, `error` cuando ninguno se resolvió y alguno falló, o `unavailable` cuando todos carecen de integración. Muestra los resultados por alcance. Para reintentar un resultado parcial, envía solo el alcance que falló. Después del borrado local, vuelve a consultar la cabecera y los ajustes visibles.

El alcance `profile` borra el nombre visible local y la preferencia de avisos en el almacén conectado. Conserva el nombre de la cuenta, el progreso y los intentos. La ficha de Privacidad muestra AsyncStorage y el dispositivo con los almacenes locales, o SQLite y la API de 480 Academy con los almacenes HTTP.

### Estados de lectura

| Estado | Aciertos | Certificados |
| --- | --- | --- |
| `available` | Totales y porcentaje. | Certificados emitidos para el alumno. |
| `empty` | Totales a cero, porcentaje `null` y «Sin respuestas». | Lista vacía y «Aún no hay certificados disponibles». |
| `unavailable` | Totales y porcentaje `null` y «Resultados aún no disponibles». | Lista vacía y el mismo mensaje, con estado de emisor ausente. |
| `error` | Totales y porcentaje `null`, código `ASSESSMENTS_ERROR` y mensaje de reintento. Los cursos y la cabecera siguen disponibles. | Código `CERTIFICATES_ERROR` y mensaje de reintento. La lista incluida en ese estado está vacía. |

Repite `getProfile` al reintentar Aciertos y `getCertificates` al reintentar Certificados. Si ya habías recibido datos correctos, conserva esa vista con el aviso de error mientras reintentas.

Las operaciones también pueden rechazar la promesa. Usa `error.code` para decidir la acción y `error.message` para mostrar el mensaje en español.

| Código | Acción |
| --- | --- |
| `INVALID_STUDENT` | Recupera el ID válido de la sesión. |
| `STORAGE_ERROR` | Conserva el último dato confirmado y ofrece reintentar. Puede venir de Cursos o del almacenamiento local de Perfil. En el borrado se devuelve en el resultado de ese alcance. |
| `IDENTITY_ERROR` | Conserva la última cabecera válida de esa sesión y reintenta la consulta. |
| `INVALID_DISPLAY_NAME` | Pide un nombre de texto con algún carácter visible. |
| `DISPLAY_NAME_READ_ONLY` | El proveedor de identidad gestiona el nombre. |
| `INVALID_NOTIFICATION_PREFERENCE` | Envía un booleano. |
| `INVALID_DELETE_SCOPE` | Usa un conjunto de uno o más IDs de alcance admitidos. |
| `TUTOR_DELETE_ERROR` | Muestra el resultado del alcance Tutor y permite reintentarlo. |

## Ejemplos de respuesta

Alumno nuevo de la demo.

```js
{
  identity: { studentId: 'demo-a', displayName: 'Alumno', initials: 'A', source: 'default' },
  summary: {
    courses: 0,
    completedLessons: 0,
    accuracy: {
      status: 'unavailable', correctAnswers: null, evaluatedAnswers: null, percentage: null,
      message: 'Resultados aún no disponibles.',
    },
  },
  sections: [
    { id: 'certificates', title: 'Certificados', available: false },
    { id: 'privacy', title: 'Mis datos y privacidad', subtitle: 'Qué recibe el tutor y cómo borrarlo', available: true },
    { id: 'notifications', title: 'Notificaciones', available: true },
    { id: 'account', title: 'Ajustes de la cuenta', available: true },
  ],
}
```

Tras iniciar Java, confirmar la lección `1.1` y guardar el nombre local, cambian `identity` y `summary`. `sections` tiene el mismo contenido.

```js
{
  identity: { studentId: 'demo-a', displayName: 'Álex de la Peña', initials: 'ÁP', source: 'local' },
  summary: {
    courses: 1,
    completedLessons: 1,
    accuracy: {
      status: 'unavailable', correctAnswers: null, evaluatedAnswers: null, percentage: null,
      message: 'Resultados aún no disponibles.',
    },
  },
}
```

Si se conecta Test o Repaso y el alumno registra dos intentos finalizados de 1/1 y 1/3, `summary.accuracy` devuelve `{ status: 'available', correctAnswers: 2, evaluatedAnswers: 4, percentage: 50, message: null }`.

## Proveedores opcionales

Inyéctalos junto a `courses` y `profileStore` cuando sus servicios estén disponibles. Cada método recibe únicamente el ID opaco del alumno. El adaptador de identidad debe verificar que corresponde a la sesión activa, y los demás adaptadores deben consultar o borrar solo datos de ese alumno. Pueden describir el almacenamiento y los destinatarios reales que verá el alumno con `privacy: { storage: string, recipients: string[] }`.

| Proveedor | Contrato |
| --- | --- |
| `identity` | `getIdentity(studentId)` resuelve `{ studentId, displayName, joinedAt? }` con el nombre autorizado y la fecha de alta si se conoce. Un resultado `null` indica que la identidad de sesión no se pudo resolver. |
| `assessments` | `listAttempts(studentId)` devuelve filas `{ id, studentId, status, correctAnswers, evaluatedAnswers }`. Si hay dos fuentes, el adaptador agrega las listas y asigna el mismo ID estable a las copias de un mismo intento. Perfil usa la primera copia propia con `status: 'finalized'`, suma sus conteos y redondea `100 × correctas / evaluadas`. Los conteos deben ser enteros no negativos, con correctas menores o iguales a evaluadas. |
| `certificates` | `listIssuedCertificates(studentId)` devuelve certificados ya emitidos como `{ id, studentId, title, issuedAt? }`. En la app se monta [el adaptador de certificados](../certificados/README.md). La lista pública de Perfil conserva solo ID, título y fecha. |
| `tutor` | Admite `deleteHistory(studentId)` cuando hay historial y un borrado disponible. Debe ser idempotente y resolver `'deleted'` tras borrar o `'empty'` si ya estaba vacío. Si el método falta, Privacidad informa de que el borrado no está disponible. |

Con una cuenta de la API, monta `createHttpProfileStore(enviar)` y comparte con Test el mismo `createHttpAttempts(enviar)` como proveedor `assessments`. Usa el `nombre` de la sesión como `displayName` en `identity`. Los almacenes pueden declarar su propiedad opcional `privacy`, con la misma forma que los proveedores. Cursos traslada la información de su almacén a Perfil. [Montaje con sesión HTTP](../../api/README.md#conectar-los-almacenes-a-la-sesión)

La consulta de Perfil usa Cursos, el catálogo empaquetado y los almacenes conectados. El coste adicional de inferencia es **0 € por alumno y mes**. [Preparación y coste de producción](../../SPEC.md#9-coste)

El adaptador de AsyncStorage usa `getItem`, `setItem` y `removeItem` sobre una clave versionada por alumno. Las ediciones y borrados del mismo alumno se ejecutan en orden sobre el mismo almacén. Solo la ausencia de un registro devuelve los valores iniciales. El borrado de Perfil usa su propio registro. El ID, nombre, ajustes, progreso y respuestas quedan fuera de los registros de diagnóstico y de las peticiones a reproducción o IA que pudiera iniciar Perfil.

## Verificación y demo de cinco minutos

Ejecuta desde la raíz con Node 22.15 o superior. El cargador reutiliza el catálogo empaquetado y bloquea la carga de transcripciones.

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/cursos/cursos.test.mjs tests/inicio/inicio.test.mjs tests/leccion/leccion.test.mjs tests/perfil/perfil.test.mjs
```

1. **0:00–1:00.** Con un alumno nuevo, abre «Perfil» con una mano. Comprueba «Alumno», 0 cursos, 0 lecciones, aciertos sin dato y el mensaje de Certificados.
2. **1:00–3:00.** Desde Inicio, empieza Java, guarda `00:42` en la primera lección y vuelve a Perfil. Debe mostrar 1 curso y 0 lecciones. Avanza al final del vídeo y confirma. Al volver a Perfil y al reabrir la app, debe mostrar 1 curso y 1 lección.
3. **3:00–5:00.** Cambia el nombre, activa los avisos y comprueba que se guardaron. En Privacidad, muestra el alcance del borrado, confirma el de los ajustes locales y abre Perfil otra vez. Comprueba el nombre de reserva, los avisos desactivados y el progreso intacto. En el teléfono con Expo Go, verifica la carga en 4G, los textos en español y la confirmación del borrado.
