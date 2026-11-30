# Interfaz · Perfil y privacidad (rama `UI-Perfil`)

Pantalla 8 del mockup, layout 1 «Resumen» (`agrupado-p480-22331131`). Issues #3 (privacidad) y #1 (interfaz). Usa el servicio `profile` de `src/perfil` tal cual: no cambia `src/`, `api/` ni los ficheros compartidos de `app/`.

## Ficheros

| Fichero | Qué hace |
| --- | --- |
| `app/src/app/(tabs)/perfil.js` | Cabecera (iniciales y nombre), resumen (cursos, lecciones, % de aciertos) y las tres secciones. Se refresca al volver a la pestaña con `useFocusEffect`. |
| `app/src/app/ajustes/privacidad.js` | `getPrivacy`: qué se guarda, para qué, dónde y quién lo recibe. Borrado por partes con `deletePrivacyData`, con confirmación y resultado de cada parte. |
| `app/src/app/ajustes/notificaciones.js` | Interruptor con `getNotifications` y `setNotifications`. Avisa de que el envío aún no existe. |
| `app/src/app/ajustes/cuenta.js` | Nombre de la cuenta (solo lectura) y «Cerrar sesión» con `useSesion().salir()`. |
| `app/src/componentes/perfil/` | Piezas propias: avatar con iniciales, tarjeta de cifra, interruptor en fila y confirmación que funciona también en web. |

## Decisiones

- **Sin Certificados:** se filtra la entrada `certificates` de `sections`. 480 no los emite.
- **Nombre visible en solo lectura** (lo decidió Andrés el 30/11). `servicios.js` monta Perfil con el proveedor `identity`, que da el nombre de la cuenta; con él, `setDisplayName` responde `DISPLAY_NAME_READ_ONLY`. Ajustes muestra el nombre y el `accountMessage` del servicio. Editarlo queda **por definir**.
- **Aciertos sin dato:** `percentage: null` se muestra como «—» con el mensaje del servicio debajo; `0` se muestra como «0 %».
- **Notificaciones:** se guarda la preferencia, pero se dice claro que la app aún no envía avisos (`delivery.message`).
- **Confirmación de borrado:** `Alert.alert` no muestra botones en web, así que la confirmación es un aviso dentro de la pantalla, igual en móvil y en navegador.
- Textos para alumnos (hay menores): frases cortas, sin jerga. Los datos de cada fila salen de `getPrivacy`; la pantalla añade un titular sencillo por tipo de dato.

- **La confirmación de borrado ocupa el sitio del grupo «Borrar mis datos»**, para que se vea donde se ha pulsado sin desplazarse.
- **Recuentos anónimos:** la ficha añade una fila fija para los recuentos del panel, que no pasan por Perfil porque van sin cuenta.
- Las subpantallas no están en `navegacion.js` (no se puede tocar): Perfil las abre con `router.push('/ajustes/…')`.

## Problemas al probar en el navegador

- **La API no envía cabeceras CORS**, así que la app web (puerto 8105) no puede llamarla (puerto 3105). En Expo Go no pasa. Para probar se usó un proxy local fuera del repo que añade CORS (puerto 3115). No se ha tocado `api/`.
- **`CI=1 npx expo start` desactiva la vigilancia de ficheros:** Metro sigue sirviendo el código viejo aunque cambies el fichero. Arranca Expo sin `CI=1`.
- **`pkill -f api/start.mjs` en un hilo mata las API de todos los hilos.** Se arrancó la API con un envoltorio de nombre propio.

## Cómo se comprueba

1. `cd app && npx expo export --platform android --output-dir /tmp/export-perfil`.
2. Las dos suites de Node de `AGENTS.md`.
3. En el navegador contra la API en el puerto 3105, con la cuenta de avance (intento de 5/8): ver 63 %, borrar los ajustes y el historial del tutor, cambiar los avisos y cerrar sesión.
4. En el móvil con Expo Go, lo prueba Andrés.

Herramienta y modelo: Claude Code con Claude Opus 5.5.
