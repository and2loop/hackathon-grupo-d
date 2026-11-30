# 480 Academy · Aprendizaje desde el móvil

Prototipo del **equipo D** para el reto de 480 Academy en la hackatón de Learn by dō. La app ayuda al alumno a retomar un curso, comprobar qué ha entendido y volver al segundo del vídeo que explica cada duda. En un panel web, los tutores de la academia ven qué tramos conviene reforzar a partir de los resultados agregados.

**El tramo de vídeo conecta todo el recorrido.** Un short destaca una idea, una pregunta del test apunta al tramo que la explica y el tutor digital puede citar ese mismo minuto. El panel reúne los fallos de ese tramo para que los tutores sepan dónde intervenir.

## Qué incluye

### App del alumno

La barra inferior da acceso a **Inicio**, **Cursos**, **Repaso** y **Perfil**.

- **Cuenta y progreso.** Registro con usuario, contraseña y nombre visible. Inicio ofrece continuar desde el último marcador. El progreso se guarda en la API y se recupera al entrar desde otro dispositivo.
- **Lecciones y shorts.** Cada lección tiene un vídeo de YouTube, apartados con marcas de tiempo y un feed vertical de momentos clave. Desde un short se puede abrir el tramo del vídeo o preguntar al tutor digital.
- **Test de lección.** Ocho preguntas, con una de tres variantes por pregunta clave. Se aprueba con 6 de 8. Si se aprueba antes de ver el vídeo, la lección cuenta como hecha. Cada fallo ofrece un enlace «Ver MM:SS». La lección 1.1 es la presentación y se completa viendo el vídeo.
- **Repaso y tutor digital.** El alumno elige lecciones y genera un test que prioriza sus fallos. También puede consultar el historial y preguntar sobre una lección. El tutor digital cita tramos del temario con enlaces al vídeo.
- **Perfil y privacidad.** Muestra el avance y el porcentaje de aciertos. «Mis datos y privacidad» explica qué se guarda, dónde y quién lo recibe, y permite borrar los ajustes de Perfil y el chat del dispositivo.

### Panel de tutores

En [`http://127.0.0.1:3000/panel`](http://127.0.0.1:3000/panel), desde el ordenador que ejecuta la API. Ordena los tramos por fallos y las lecciones por saltos, enlaza al minuto del vídeo y permite filtrar desde una fecha. Solo muestra grupos que alcanzan cinco eventos. El resumen semanal explica hasta tres tramos a partir de sus recuentos y del catálogo. Los recuentos de los **1.200 alumnos simulados** se distinguen en el panel.

## Arranque rápido

Necesitas **Node.js 22.15 o posterior** según la guía del proyecto, **npm** y **Expo Go compatible con Expo SDK 58**. Si usas Nix, `nix develop` carga el entorno del repositorio. Para probar en el teléfono, conecta el móvil y el ordenador a la misma red, con los puertos TCP **8081** (Metro) y **3000** (API) accesibles desde el móvil. Si la wifi aísla los dispositivos, usa el punto de acceso del teléfono.

```bash
git clone https://github.com/and2loop/hackathon-grupo-d.git
cd hackathon-grupo-d
```

1. **Terminal 1 · API y datos de demo.** En Linux, ejecuta `bash scripts/demo.sh` desde la raíz. El script prepara una base SQLite fuera del repositorio, crea dos cuentas con las credenciales de prueba que elijas, carga los recuentos simulados y arranca la API. En Windows, sigue los [comandos de PowerShell](app/README.md#en-windows-powershell). También puedes [preparar las cuentas y arrancar la API a mano](api/README.md#preparar-las-cuentas-de-demo).
2. **Terminal 2 · App móvil.** Desde la raíz:

   ```bash
   cd app
   npm ci
   npx expo start
   ```

   Escanea el QR con Expo Go y entra con una de las cuentas de demo.
3. **Panel.** Abre [`http://127.0.0.1:3000/panel`](http://127.0.0.1:3000/panel) en el ordenador. La cuenta con avance empieza en la lección 3.2, en **01:36**. Para enseñar el ciclo completo, retoma la lección, abre un short, falla una pregunta, sigue su enlace al vídeo y consulta el recuento en el panel. [Guion de cinco minutos](docs/demo.md)

Metro y la API suelen estar en el mismo ordenador. La app detecta ese host en el puerto `3000`. Si cambias la dirección o el puerto, configura `EXPO_PUBLIC_API_URL` con la URL que el móvil pueda alcanzar. El [README de la app](app/README.md#arrancar-la-demo) recoge los detalles de red, del cortafuegos y de la ejecución en navegador.

## Arquitectura

```mermaid
flowchart LR
    App["App del alumno<br/>Expo y Expo Router"] --> Servicios["Servicios de aprendizaje<br/>JavaScript"]
    Servicios --> Catalogo["Catálogo JSON<br/>y transcripciones"]
    App --> YouTube["Reproductor de YouTube"]
    Servicios -->|"Sesión, progreso, intentos y tutor"| API["API HTTP de Node.js"]
    Servicios -->|"Lotes de eventos anónimos"| API
    API --> Catalogo
    API --> SQLite[("SQLite")]
    Panel["Panel de tutores<br/>en el ordenador de la API"] --> API
    API --> Modelos["Tutor y resumen<br/>extractivo local o DeepSeek"]
```

| Ruta | Qué encontrarás |
| --- | --- |
| [`app/`](app/README.md) | Pantallas de React Native, rutas de Expo Router, reproductor y montaje de los servicios por sesión. |
| [`src/`](docs/recursos.md) | Lógica de cursos, lecciones, shorts, tests, repaso, tutor, perfil y analítica. Los servicios reciben sus dependencias y pueden probarse por separado. |
| [`src/data/`](src/data/README.md) | Catálogo generado a partir de subtítulos, con marcas de tiempo, transcripciones y banco de preguntas. Acceso mediante `catalog.js`. |
| [`api/`](api/README.md) | Servidor HTTP con módulos de Node, persistencia con `node:sqlite`, corrección de intentos, tutor digital y panel. |
| `tests/` | Suites de `node:test` por módulo, con cargadores de catálogo separados. |
| [`scripts/demo.sh`](scripts/demo.sh) | Preparación de las cuentas, la base de datos y los recuentos simulados de la demo. |

El catálogo de muestra, `java-desde-0`, cubre los 15 primeros vídeos del curso de Aula en la nube. Contiene **4 módulos, 15 lecciones, 185 tramos, 51 shorts y preguntas para 14 lecciones**. Esta parte del curso introduce algoritmos y pseudocódigo. Cada short reproduce el vídeo original entre dos marcas de tiempo. El catálogo se prepara una vez y se incluye con la app.

### Datos e IA

| Datos | Tratamiento |
| --- | --- |
| Cuentas, progreso, ajustes e intentos | SQLite en la API. El registro prescinde del correo electrónico y deriva el hash de la contraseña con `scrypt` y sal. Las rutas privadas usan un token de sesión. |
| Conversación con el tutor digital | El historial se guarda en AsyncStorage, en el dispositivo. La API usa un contador por alumno y día para aplicar el límite de 20 preguntas. |
| Contexto para el tutor digital | El modelo recibe la lección, la pregunta y hasta cuatro mensajes recientes. La API filtra patrones de correo, teléfono y DNI del texto y omite los campos de identidad de la cuenta. |
| Analítica y resumen semanal | Recuentos por día y tramo o lección en tablas separadas de las cuentas. El resumen recibe el periodo, los recuentos y el contenido de los tramos seleccionados. |

El arranque usa por defecto un **modelo extractivo local** para el tutor y el resumen, con contenido del catálogo y sin clave. Si se configura `DEEPSEEK_API_KEY` en el servidor, ambos usan DeepSeek (`deepseek-chat` por defecto, configurable con `DEEPSEEK_MODEL`) con respaldo local ante errores del proveedor. El modelo de producción sigue por definir. [Configuración de la API](api/README.md#arrancar)

## Pruebas

Ejecuta las suites desde la raíz. En Bash:

```bash
node --import ./tests/cursos/catalog-loader.mjs --test tests/{analitica,cuentas,cursos,data,inicio,leccion,perfil,repaso,resumen,shorts,test}/*.test.mjs
node --import ./tests/tutor/catalog-loader.mjs --test tests/tutor/*.test.mjs
```

En PowerShell:

```powershell
$modulos = 'analitica','cuentas','cursos','data','inicio','leccion','perfil','repaso','resumen','shorts','test'
$general = foreach ($modulo in $modulos) {
    Get-ChildItem -Path "tests/$modulo" -Filter '*.test.mjs' -File | Select-Object -ExpandProperty FullName
}
$tutor = @(Get-ChildItem -Path 'tests/tutor' -Filter '*.test.mjs' -File | Select-Object -ExpandProperty FullName)
node --import ./tests/cursos/catalog-loader.mjs --test @general
node --import ./tests/tutor/catalog-loader.mjs --test @tutor
```

El tutor usa el cargador de la API porque necesita las transcripciones. Para verificar también el empaquetado Android, ejecuta `npx expo export --platform android` desde `app/`. La comprobación del recorrido completo en un móvil queda registrada en el [issue #1](https://github.com/and2loop/hackathon-grupo-d/issues/1).

## Documentación del proyecto

| Documento | Contenido |
| --- | --- |
| [Enunciado del reto](docs/enunciado/README.md) | Contexto de 480 Academy y requisitos de la hackatón. |
| [Especificación](SPEC.md) y [decisiones](docs/decisiones.md) | Historias de usuario, arquitectura, alcance y decisiones de producto. |
| [Mockups](docs/mockups/README.md) | Propuestas visuales y combinación elegida para la app. |
| [Recursos del código](docs/recursos.md) | Índice de módulos, contratos y pruebas. |
| [Contribución](CONTRIBUTING.md) y [guía del repositorio](AGENTS.md) | Acuerdos de trabajo, convenciones y proceso de revisión. |
| [Bitácora](BITACORA.md) | Evolución del proyecto y verificaciones registradas por el equipo. |
