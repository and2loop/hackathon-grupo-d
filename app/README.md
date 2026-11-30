# App del alumno (Expo)

La app móvil de 480 Academy. Usa la lógica de `../src` (servicios con sus pruebas en Node) y habla con nuestra API (`../api`).

## Arrancar la demo

Necesitas:
- **Node 22.15 o posterior** en el ordenador (en NixOS, `nix develop` en la raíz del repo lo trae).
- **Expo Go** actualizado en el móvil (la app usa Expo SDK 58).
- **Móvil y ordenador en la misma wifi.** Si la wifi (por ejemplo, `eduroam`) impide que se vean entre sí, conecta el ordenador a los **datos compartidos (punto de acceso) del móvil**.
- **Puertos TCP `8081` (Expo/Metro) y `3000` (API) abiertos** en el cortafuegos del ordenador. Si solo está abierto el `8081`, la app cargará en Expo Go pero al pulsar **Entrar** dirá que no puede conectar con la API.

### En Linux (Fedora, Ubuntu, NixOS…) o macOS

Hacen falta dos terminales en el mismo ordenador:

```bash
# Terminal 1 (desde la raíz del repo): prepara la base de demo fuera del repo y arranca la API
scripts/demo.sh

# Terminal 2 (desde app/): instala dependencias y muestra el QR
cd app
npm ci          # solo la primera vez o tras actualizar dependencias
npx expo start  # escanea el QR con Expo Go (sin CI=1)
```

`scripts/demo.sh` te pedirá un usuario y una contraseña para cada cuenta de demo (las crea en tu base local `~/.local/state/480-academy/demo.sqlite`, nunca dentro del repo) y arranca la API aceptando conexiones del móvil (`API_HOST=0.0.0.0`). Si prefieres hacerlo paso a paso a mano, mira [api/README.md](../api/README.md#preparar-las-cuentas-de-demo).

### En Windows (PowerShell)

En Windows es más sencillo arrancar con Node directamente en PowerShell (sin depender de `bash`):

```powershell
# Terminal 1 (desde la raíz del repo): prepara la base fuera del repo y arranca la API
$env:API_DATABASE = "$env:LOCALAPPDATA\480-academy\demo.sqlite"
New-Item -ItemType Directory -Force -Path (Split-Path $env:API_DATABASE) | Out-Null
$env:DEMO_AVANCE_USER = "alumno"
$env:DEMO_AVANCE_PASSWORD = "elige-una-password"
$env:DEMO_NUEVA_USER = "nuevo"
$env:DEMO_NUEVA_PASSWORD = "elige-otra-password"
node api/preparar-demo.mjs
node api/preparar-estadisticas-demo.mjs
Remove-Item Env:DEMO_AVANCE_PASSWORD, Env:DEMO_NUEVA_PASSWORD
$env:API_HOST = "0.0.0.0"
node api/start.mjs
```

```powershell
# Terminal 2 (desde app/): instala dependencias y muestra el QR
cd app
npm ci
npx expo start
```

> **Si la app no conecta en Windows:** comprueba que tu conexión wifi está marcada como **Red privada** (no pública) y abre los puertos `8081` y `3000` como se explica abajo.

### Cortafuegos y puertos (`8081` y `3000`) según tu sistema

- **Fedora (`firewalld`):**
  ```bash
  # Temporal (se cierra al reiniciar):
  sudo firewall-cmd --add-port=8081/tcp --add-port=3000/tcp

  # O fijo entre reinicios:
  sudo firewall-cmd --permanent --add-port=8081/tcp --add-port=3000/tcp
  sudo firewall-cmd --reload
  ```
  *(Para cerrarlos después si los dejaste fijos: cambia `--add-port` por `--remove-port` y vuelve a ejecutar `sudo firewall-cmd --reload`.)*

- **Windows (PowerShell como administrador):**
  ```powershell
  New-NetFirewallRule -DisplayName "480 Academy Metro (8081)" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow
  New-NetFirewallRule -DisplayName "480 Academy API (3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
  ```
  *(Para borrar las reglas cuando termines: `Remove-NetFirewallRule -DisplayName "480 Academy*"`.)*

- **NixOS:**
  - Temporal hasta reiniciar:
    ```bash
    sudo nixos-firewall-tool open tcp 8081
    sudo nixos-firewall-tool open tcp 3000
    ```
  - O declarativo en `configuration.nix`:
    ```nix
    networking.firewall.allowedTCPPorts = [ 8081 3000 ];
    ```

La app busca la API automáticamente en el mismo ordenador que sirve Expo, en el puerto `3000`. Si está en otro puerto o dirección, arranca Expo con `EXPO_PUBLIC_API_URL=http://<ip>:3000 npx expo start` (en PowerShell: `$env:EXPO_PUBLIC_API_URL="http://<ip>:3000"; npx expo start`). En desarrollo, la pantalla de **Entrar** muestra abajo la dirección que está usando.

> **Nota sobre `npx expo start --tunnel`:** el túnel solo expone Metro (`8081`), no la API (`3000`). Si usas `--tunnel`, el móvil seguirá necesitando llegar al puerto `3000` de tu ordenador y tendrás que pasar `EXPO_PUBLIC_API_URL=http://<ip-del-ordenador>:3000`.

## Cómo está hecha

```
app/
  src/
    app/                 pantallas (Expo Router: cada fichero es una ruta)
      _layout.js         sesión y pila de navegación; sin sesión manda a /entrar
      entrar.js          entrar o crear cuenta
      (tabs)/            barra inferior: index (Inicio), cursos, repaso y perfil
      leccion/[lessonId].js
      test/[lessonId].js
      shorts.js
      tutor.js
    componentes/         piezas comunes: Pantalla, Boton, Grupo/Fila, Cargando, ErrorConReintento, VideoYouTube y useCarga
    sesion.js            useSesion(): servicios, studentId, entrar, registrarse y salir
    servicios.js         monta los servicios de ../src con el transporte de la sesión (una sola instancia de Cursos)
    navegacion.js        rutas, parámetros y funciones para abrir cada pantalla
    catalogo.js          lo que las pantallas usan del catálogo (COURSE_ID, secondsToMMSS…)
    config.js            dirección de la API
    tema.js              colores y medidas de los mockups
  metro.config.js        deja a Metro usar ../src con los paquetes de app/node_modules
```

## Una pantalla, paso a paso

```js
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { useCarga } from '../../componentes/useCarga.js';
import { COURSE_ID } from '../../catalogo.js';
import { irATest } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';

export default function Leccion() {
  const { lessonId } = useLocalSearchParams();
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const { datos, error, cargando, recargar } = useCarga(
    () => servicios.lesson.loadLesson(studentId, { courseId: COURSE_ID, lessonId }),
    [lessonId],
  );
  if (cargando) return <Cargando />;
  if (error) return <ErrorConReintento error={error} onReintentar={recargar} />;
  // … pinta `datos` y abre el test con irATest(router, { lessonId, entry: 'before_video' })
}
```

## Cómo se comprueba

- `npx expo export --platform android --output-dir /tmp/export` tiene que empaquetar sin errores.
- `npx expo start --web` abre la app en el navegador. Sirve para capturas, pero el vídeo de YouTube se ve mejor en el móvil.
- La prueba buena es en el móvil con Expo Go. Para el «hecho», sigue [CONTRIBUTING.md](../CONTRIBUTING.md).

## Certificados

Abre **Perfil → Certificados**. Los cursos terminados permiten solicitar una credencial y muestran las lecciones pendientes de acreditar si faltan pruebas. El detalle muestra nombre y apellidos, curso, fecha de finalización y fecha de emisión. «Compartir código» incluye la clave pública para que el administrador de la empresa pueda verificar la firma. El curso terminado también ofrece acceso desde su temario. [Recorrido en Expo Go y verificador](../api/README.md#despliegue-y-recorrido)
