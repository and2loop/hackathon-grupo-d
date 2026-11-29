# API de Cuentas · 480 Academy

## Arrancar

Desde la raíz, con Node 22.15 o posterior. La API usa los módulos incluidos en Node.

```sh
node api/start.mjs
```

Por defecto escucha en `127.0.0.1:3000` y guarda los datos en `api/datos/academia.sqlite`. Para acceder desde un móvil en la misma red de demo, ejecuta `API_HOST=0.0.0.0 node api/start.mjs` y usa en la app la IP local del equipo que sirve la API. `API_PORT` y `API_DATABASE` permiten cambiar el puerto y el fichero. Para exponer la API fuera del equipo y de la red de demo, sirve las rutas bajo HTTPS.

`createApiServer(db)` recibe la conexión abierta con `abrirBaseDeDatos(ruta)` y devuelve un servidor de Node. Quien lo crea conserva la responsabilidad de cerrar la conexión. El arranque de la API carga el catálogo mediante `api/catalog-loader.mjs`. El cargador añade el atributo JSON que necesita Node para el import generado para Metro.

## Rutas

Envía los cuerpos con `Content-Type: application/json`. Las rutas de progreso y perfil usan `Authorization: Bearer <token>`. Cada petición se aplica al alumno de ese token.

| Llamada | Recibe | Devuelve |
| --- | --- | --- |
| `POST /registro` | `{ usuario, contraseña, nombre }` | `201` y `{ token, studentId, nombre }` |
| `POST /login` | `{ usuario, contraseña }` | `200` y `{ token, studentId, nombre }` |
| `GET /progreso/:courseId` | Id del curso, p. ej. `java-desde-0` | `200` y `CourseProgress` o `null` si falta inscripción |
| `PUT /progreso/:courseId` | `{ completedLessonIds, resumeLessonId, positions }` | `200` y el progreso guardado. Cada marcador de `positions` admite `positionSeconds`, `videoId` y `segmentId` |
| `GET /perfil` | — | `200` y `ProfileSettings` o `null` si faltan ajustes guardados |
| `PUT /perfil` | `{ localDisplayName, notificationsEnabled }` | `200` y los ajustes guardados |
| `DELETE /perfil` | — | `200` y `true` si borró ajustes, o `false` si ya estaban vacíos |

`GET` y `PUT` de progreso y perfil devuelven `ETag`. Para actualizar a partir de un registro leído, envía su `ETag` en `If-Match`. Si otro cliente lo modificó durante la operación, la API devuelve `412` y el almacén HTTP vuelve a leer y aplicar el cambio, hasta tres escrituras. La función de cambio debe ser síncrona y carecer de efectos externos. El servidor también acepta un `PUT` directo sin `If-Match` para sustituir el registro completo.

El usuario se guarda sin espacios exteriores, en minúsculas y en Unicode NFC. El nombre visible se guarda sin espacios exteriores. Los límites son 100 bytes para usuario, 160 para nombre y 256 para contraseña. Los espacios de la contraseña se conservan.

### Errores

La API devuelve `{ code, message }`.

| Código | Cuándo ocurre |
| --- | --- |
| `INVALID_BODY` (400) | El cuerpo carece de un objeto JSON válido. |
| `INVALID_ACCOUNT` (400) | Faltan campos de la cuenta, están en blanco o exceden el límite. |
| `INVALID_PROGRESS` (400), `INVALID_PROFILE` (400) | El registro no cumple el formato de su ruta. |
| `INVALID_CREDENTIALS` (401) | El usuario o la contraseña son incorrectos. |
| `UNAUTHORIZED` (401) | Falta un token vigente. |
| `NOT_FOUND` (404), `COURSE_NOT_FOUND` (404) | Ruta o curso desconocido. |
| `METHOD_NOT_ALLOWED` (405) | El método no está disponible para esa ruta. |
| `USER_EXISTS` (409) | Ya existe una cuenta con ese usuario. |
| `STALE_RECORD` (412) | El registro cambió desde la última lectura. |
| `BODY_TOO_LARGE` (413) | El cuerpo supera 64 KiB. |
| `INTERNAL_ERROR` (500) | La API no pudo completar la operación. |

## Conectar los almacenes a la sesión

Crea un transporte por sesión. Los almacenes verifican el resultado y conservan las firmas de Cursos y Perfil. El `studentId` que recibe el transporte se utiliza para comprobar la sesión activa en el dispositivo.

```js
import { createCoursesService, createHttpProgressStore } from '../src/cursos/index.js';
import { createHomeService } from '../src/inicio/index.js';
import { createLessonService } from '../src/leccion/index.js';
import { createHttpProfileStore, createProfileService } from '../src/perfil/index.js';

export function montarServicios(baseUrl, sesion) {
  async function enviar(studentId, { method, path, body, headers }) {
    if (studentId !== sesion.studentId) throw new Error('La sesión ha cambiado.');
    const respuesta = await fetch(baseUrl + path, {
      method,
      headers: {
        ...headers,
        Authorization: `Bearer ${sesion.token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: respuesta.status,
      body: await respuesta.json(),
      etag: respuesta.headers.get('ETag'),
    };
  }

  const courses = createCoursesService(createHttpProgressStore(enviar));
  return {
    courses,
    home: createHomeService(courses),
    lesson: createLessonService(courses),
    profile: createProfileService({ courses, profileStore: createHttpProfileStore(enviar) }),
  };
}
```

El almacén HTTP de Perfil devuelve `{ localDisplayName: null, notificationsEnabled: false }` cuando la API devuelve `null`. Si se conecta el proveedor de identidad de Perfil, usa `nombre` del registro o acceso como `displayName` de la sesión.

## Datos, privacidad y coste

SQLite guarda un identificador opaco por cuenta, el usuario y el nombre visible. La contraseña se deriva con `scrypt` y una sal aleatoria por cuenta. La sesión dura siete días y SQLite conserva la huella del token. Borrar los ajustes de Perfil afecta solo a su registro. Registro, acceso, progreso y perfil tienen un coste de inferencia de 0 €.

## Comprobar y preparar la demo

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/*/*.test.mjs
```

Las pruebas de Cuentas usan un fichero SQLite temporal y un transporte inyectado. Dos sesiones independientes recuperan la lección `1.1` en el segundo `42.5` y su marcador de short, incluso al reabrir SQLite. El arranque y las rutas básicas también se han comprobado por HTTP local. La comprobación en teléfonos queda con la integración de interfaz.

La preparación de las cuentas de demostración y las rutas de intentos están pendientes de que el banco y `findQuestion` lleguen a `main`. [Plan de Cuentas](../agents/cuentas-instrucciones.md) · [PR #24](https://github.com/and2loop/hackathon-grupo-d/pull/24)
