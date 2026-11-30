# Guion de la demo · 5 minutos

La demo enseña **el ciclo anclado al segundo exacto del vídeo** ([SPEC §10](../SPEC.md#10-idea-original)): el alumno retoma el vídeo donde lo dejó, ve los shorts, falla una pregunta del test, la app le lleva al segundo que lo explica, el tutor digital le cita otro minuto y, en el portátil, el panel de tutores cuenta ese fallo sin saber de quién es.

- **Quién:** una persona con el móvil y otra en el portátil (panel y diapositivas).
- **Cuenta:** la cuenta con avance (7 de 15 lecciones, a medias en la 3.2, minuto `01:36`).
- **Lección:** 3.2, «Estructuras alternativas (SI)», 9:44 de vídeo, 3 shorts.
- **Diapositivas:** [deck en claude.ai](https://claude.ai/artifact/Ca7BAJqMcmoAemJPCwq8Em) (3 diapositivas con notas para quien presenta; se descarga en .pptx o PDF). Es privado hasta que Andrés lo comparta desde su menú «Compartir».

> **Pendiente de ensayar.** Las pantallas se están terminando en paralelo. Los nombres de los botones salen de los mockups y de los contratos de los servicios. Cuando estén en `main`, se ensaya y se ajusta este guion a lo que hace cada pantalla.

## Antes de empezar (lista de comprobación)

Hazla 15 minutos antes de la demo.

- [ ] **Red.** El portátil y el móvil, en la misma wifi. Si la wifi de la universidad no deja que se vean (pasa a menudo en eduroam), conecta el portátil a los **datos compartidos del móvil**.
- [ ] **Cortafuegos.** Los puertos TCP **8081** (Metro) y **3000** (API) abiertos en el portátil. Si falta el `3000`, la app carga en Expo Go pero no puede entrar. Pasos para Fedora, Windows y NixOS en [app/README.md](../app/README.md#cortafuegos-y-puertos-8081-y-3000-según-tu-sistema).
- [ ] **Expo Go** instalado y actualizado en el móvil. La app usa el SDK 58: un Expo Go antiguo no la abre.
- [ ] **Base de la demo limpia.** Si se ha ensayado, la cuenta con avance ya aprobó la 3.2 y no volverá a salir en «Continuar». Para dejarla como al principio:
  ```bash
  scripts/demo.sh --desde-cero
  ```
  El script pide los usuarios y las contraseñas de las dos cuentas de demo. No se guardan en el repo: apúntalas donde no se vean.
- [ ] **API arrancada** con `scripts/demo.sh` en una terminal. Muestra la IP del portátil y las direcciones.
- [ ] **App arrancada** en otra terminal: `cd app && npx expo start`. Escanea el QR con Expo Go. Con el puerto 3000 (el de por defecto), la app encuentra la API sola.
- [ ] **Sesión cerrada** en el móvil, para que la demo empiece en la pantalla de entrar.
- [ ] **Panel abierto** en el portátil: `http://127.0.0.1:3000/panel`. Anota cuántos fallos tiene «Qué es una estructura de control · 00:21».
- [ ] **Cómo se ve el móvil** (por decidir): en directo, proyectando la pantalla del móvil, o con la **grabación prehecha**, que es lo más seguro (ver «Grabar la demo»).
- [ ] **Brillo al máximo, no molestar activado** y batería por encima del 50 %.
- [ ] **Plan B a mano:** las pestañas de YouTube y la versión web (ver abajo).

## El guion

Los tiempos son acumulados. Lo que se dice va en cursiva. La chuleta con las respuestas de la 3.2 está al final.

### 1. Entrar · 0:00–0:20

| Toque | Se dice |
| --- | --- |
| En «Entrar», escribe el usuario y la contraseña de la cuenta con avance. Pulsa **Entrar**. | *Soy un alumno de 480 que va por la mitad del curso de Java. Para tener cuenta solo pedimos usuario, contraseña y un nombre visible: nada de email, porque hay menores.* |

### 2. Inicio → «Continuar» · 0:20–0:50

| Toque | Se dice |
| --- | --- |
| Inicio muestra la 3.2 «Estructuras alternativas (SI)» en `01:36` y que quedan unos 8 min. Pulsa **Continuar**. | *La app sabe dónde lo dejé, en este móvil o en otro, porque el progreso está en nuestro servidor.* |
| El vídeo empieza en `01:36`. Déjalo correr 3–4 segundos. | *No empieza desde el principio: empieza en el segundo exacto donde lo dejé.* |

### 3. Shorts · 0:50–1:30

| Toque | Se dice |
| --- | --- |
| En la lección, pulsa **Shorts**. Sale «Lo de dentro de una estructura de control va tabulado». | *Para quien se salta los vídeos: los momentos clave de la lección, en vertical. Una IA los eligió una sola vez al preparar el catálogo.* |
| Desliza al siguiente: «SI simple y SI doble». | *No hemos cortado ni subido ningún vídeo: un short es el mismo vídeo de YouTube entre dos segundos.* |
| Pulsa **Ver en el vídeo** y vuelve atrás. | *Y desde cada short se salta a su trozo del vídeo completo.* |

### 4. Test con un fallo · 1:30–2:40

| Toque | Se dice |
| --- | --- |
| Vuelve a la lección y pulsa **Test**. | *Ocho preguntas clave. Cada vez que repito el test salen otras variantes, así que no sirve memorizarlo.* |
| **Falla a propósito la pregunta 1** (cualquier opción que no esté en la chuleta). Sale el aviso y el botón **Ver 00:21**. | *He fallado. La app no me dice solo «mal»: me dice qué segundo del vídeo lo explica.* |
| Pulsa **Ver 00:21**. El vídeo se abre en «Qué es una estructura de control». | *Este es el ciclo: cada fallo lleva al trozo exacto que lo explica.* |
| Vuelve al test y acierta las 7 restantes con la chuleta. | *Vuelvo al test donde lo dejé.* |
| Resultado: **7 de 8, aprobado** (se aprueba con 6). La 3.2 queda hecha. | *Si lo apruebo antes de ver el vídeo, la lección cuenta como hecha. Así quien ya sabe no pierde el tiempo.* |

### 5. Tutor digital · 2:40–3:20

| Toque | Se dice |
| --- | --- |
| Pestaña **Repaso** → **Tutor**. Como acabas de aprobar la `3.2`, se abrirá en la `3.3`: pulsa **Cambiar** y elige la `3.2` (o pregunta sobre la `3.3`, p. ej. *¿Qué es una estructura repetitiva?* → `Ver 00:17`). Escribe: *¿Qué es una estructura de control?* | *Un tutor digital, disponible siempre y limitado al temario.* |
| Llega la respuesta con **Ver 00:21** (o **Ver 00:17** en la `3.3`). Púlsalo. | *También responde con el minuto exacto del vídeo, no con texto inventado.* |
| (Si sobra tiempo) Pregunta algo fuera de tema, como *¿Quién ganó el mundial?* | *Si no está en el temario, lo dice.* |
| | *Al modelo le llega la pregunta y el texto de la lección. Nunca el nombre, el usuario ni el identificador del alumno, y el servidor borra emails, teléfonos y DNI. El modelo de producción está por definir: lo ideal es una IA local, para que la pregunta no salga de nuestro servidor. Hoy responde un modelo de demo que saca las frases del propio catálogo.* |

### 6. Perfil y privacidad · 3:20–3:50

| Toque | Se dice |
| --- | --- |
| Pestaña **Perfil**. Ya marca 8 lecciones hechas y el % de aciertos con el test de ahora. | *El progreso incluye lo que acabo de hacer.* |
| Abre **Mis datos y privacidad**. | *Aquí el alumno ve qué guardamos, para qué y quién lo recibe, y lo puede borrar.* |

### 7. Panel de tutores · 3:50–4:50

Cambia al portátil.

| Toque | Se dice |
| --- | --- |
| En el panel, señala **Tramos más fallados**: «Qué es una estructura de control · 00:21» tiene un fallo más que antes. | *Este es mi fallo de hace un minuto. Ha subido solo, pero el panel no sabe quién lo hizo: guarda recuentos por tramo y día, sin alumno, sin dispositivo y sin hora.* |
| Señala la marca de **simulados**. | *Para la demo hemos cargado recuentos simulados de 1.200 alumnos, y van marcados. Por debajo de 5 no se muestra nada, para que no se pueda adivinar de quién es un fallo.* |
| Baja a **Resumen semanal para tutores**. | *Los 6 tutores no pueden seguir a 1.200 alumnos. El panel les dice qué trozo de qué vídeo explicar mejor, con su minuto, y el resumen se lo cuenta en dos frases. Solo recibe recuentos.* |

### Cierre · 4:50–5:00

*Todo apunta al mismo trozo del vídeo: el short, la pregunta, el tutor y el panel. La IA preparó esos trozos una sola vez, así que el test y el repaso cuestan 0 € por alumno.*

## Plan B

| Si falla… | Qué hacer |
| --- | --- |
| **La red** (el móvil no llega a la API) | Conecta el portátil a los datos compartidos del móvil, vuelve a lanzar `cd app && npx expo start` y escanea el QR otra vez. La API no hace falta reiniciarla: escucha en todas las redes. Si sigue sin ir, haz la demo en el portátil (fila de abajo). |
| **Expo Go** (no abre la app) | Versión web en el portátil: `cd app && npx expo start --web` y, en el navegador, la vista de móvil (F12 → icono del móvil). Es la misma app con los mismos datos. |
| **El vídeo** (YouTube no carga o va lento) | Sigue con el guion: el botón «Ver 00:21» ya enseña el segundo exacto. Si hace falta, abre en el portátil [la 3.2 en 01:36](https://www.youtube.com/watch?v=tldDbZ9MSoA&t=96s) o [en 00:21](https://www.youtube.com/watch?v=tldDbZ9MSoA&t=21s). |
| **La API** (se cierra o da error) | `Ctrl+C` y otra vez `scripts/demo.sh`. Los datos siguen en SQLite. Si la base se ha estropeado, `scripts/demo.sh --desde-cero` (pide las credenciales). |
| **El tutor** (responde mal o da error) | Sáltalo y explica el contrato: pregunta y texto de la lección, sin datos del alumno, con «Ver MM:SS». |
| **Todo** | Pon la grabación prehecha (ver «Grabar la demo») y comenta encima con el mismo guion. |

## Grabar la demo

Es el plan más seguro: no depende de la wifi del aula. Se graba en el ensayo y se usa como demo principal o como plan B.

1. Prepara todo con la lista de comprobación, incluido `scripts/demo.sh --desde-cero`.
2. Activa la grabación de pantalla del propio móvil (Android: ajustes rápidos → «Grabar pantalla»; iPhone: Centro de control → «Grabación de pantalla»).
3. Sigue el guion de los pasos 1 a 6 sin hablar. Para el paso 7, graba la pantalla del portátil con el panel mientras haces el fallo en el móvil.
4. Pasa los vídeos al portátil y ábrelos en pestañas, en orden. En la demo, narra encima con el texto en cursiva.
5. Antes de la demo de verdad, `scripts/demo.sh --desde-cero` otra vez.

## Después de un ensayo

1. `Ctrl+C` en la terminal de la API.
2. `scripts/demo.sh --desde-cero`: la cuenta con avance vuelve a la 3.2 en `01:36`, se borran los intentos y el contador del tutor (20 preguntas al día), y se cargan de nuevo los recuentos simulados de los últimos 7 días.
3. Cierra sesión en el móvil.

## El script de arranque

`scripts/demo.sh` hace, en orden:

1. Comprueba Node (22.15 o posterior) y que la base de la demo está **fuera del repositorio** (por defecto, `~/.local/state/480-academy/demo.sqlite`).
2. Prepara las dos cuentas de demo con `api/preparar-demo.mjs` (`DEMO_AVANCE_USER`, `DEMO_AVANCE_PASSWORD`, `DEMO_NUEVA_USER`, `DEMO_NUEVA_PASSWORD`) y, con `api/preparar-certificados-demo.mjs`, la empresa ficticia (`empresa-demo`), un alumno a 1 lección de terminar Java (`DEMO_CERT_USER`, `DEMO_CERT_PASSWORD`) y un administrador de empresa (`DEMO_ADMIN_USER`, `DEMO_ADMIN_PASSWORD`). Si ya existen, no pide credenciales.
3. Carga o genera fuera del repo la clave de cifrado de 32 bytes para firmar certificados (`CERTIFICADOS_CLAVE_CIFRADO`, guardada en `~/.local/state/480-academy/certificados.key` con permisos `600`).
4. Carga los recuentos simulados con `api/preparar-estadisticas-demo.mjs`. Si ya están, no los duplica.
5. Muestra la IP del portátil, el panel de tutores (`/panel`), el verificador empresarial (`/empresa/verificar`) y la API para el móvil.
6. Arranca la API con `API_HOST=0.0.0.0`. Si ya estaba arrancada en ese puerto, no arranca otra.

| Opción | Qué hace |
| --- | --- |
| `scripts/demo.sh` | Prepara lo que falte y arranca la API |
| `scripts/demo.sh --desde-cero` | Borra la base de la demo y la crea otra vez. Para después de un ensayo |
| `scripts/demo.sh --solo-preparar` | Prepara la base y muestra las direcciones, sin arrancar la API |
| `API_PORT=3001 scripts/demo.sh` | Otro puerto. El script dice cómo arrancar la app con `EXPO_PUBLIC_API_URL` |

## Chuleta: respuestas del test de la 3.2

Las opciones salen barajadas, así que busca la respuesta por su texto. Cada intento elige una de las 3 variantes de cada pregunta. Todas las variantes de una pregunta apuntan al mismo tramo.

| Pregunta | Enunciado | Respuesta correcta | Tramo («Ver MM:SS») |
| --- | --- | --- | --- |
| 1 | ¿Qué hace una estructura de control? | Según una condición, ejecuta unas instrucciones u otras | Qué es una estructura de control (00:21) |
| 1 | ¿Para qué se tabulan las instrucciones que van dentro de un SI? | Para marcar qué se ejecuta si se cumple la condición | Qué es una estructura de control (00:21) |
| 1 | Quieres que se ejecuten tres instrucciones solo cuando se cumple una condición. ¿Cómo las escribes? | Las tres tabuladas debajo de la condición | Qué es una estructura de control (00:21) |
| 2 | Debajo de SI (condición) están tabuladas las instrucciones 1 y 2. La instrucción 3 está a la misma altura que el SI. Si la condición es falsa, ¿qué se ejecuta? | Solo la instrucción 3 | Alternativas simple y doble (01:41) |
| 2 | Debajo de SI (condición) están tabuladas las instrucciones 1 y 2. La instrucción 3 está a la misma altura que el SI. Si la condición es verdadera, ¿qué se ejecuta? | Las instrucciones 1, 2 y 3 | Alternativas simple y doble (01:41) |
| 2 | En un SI-SINO, las instrucciones 1 y 2 van en el SI, la 3 va en el SINO y la 4 va después, a la altura del SI. Si la condición es falsa, ¿qué se ejecuta? | La 3 y la 4 | Alternativas simple y doble (01:41) |
| 3 | SI (condición 1) ejecuta la 1 y la 2. SINO, otro SI (condición 2) ejecuta la 3 y la 4, y su SINO, la 5. La 6 está fuera de todo. Si la condición 1 es falsa y la 2 es verdadera, ¿qué se ejecuta? | La 3, la 4 y la 6 | Alternativas anidadas (02:53) |
| 3 | SI (condición 1) ejecuta la 1 y la 2. SINO, otro SI (condición 2) ejecuta la 3 y la 4, y su SINO, la 5. La 6 está fuera de todo. Si no se cumple ninguna de las dos condiciones, ¿qué se ejecuta? | La 5 y la 6 | Alternativas anidadas (02:53) |
| 3 | En un SI con un SINO que contiene otro SI, ¿cuándo se comprueba la segunda condición? | Solo cuando la primera condición no se cumple | Alternativas anidadas (02:53) |
| 4 | En una alternativa simple, ¿qué pasa si la condición es falsa? | Se salta la instrucción del SI y se sigue | Simple y doble en un ordinograma (03:40) |
| 4 | ¿Qué diferencia una alternativa doble de una simple? | La doble hace una cosa si se cumple la condición y otra si no | Simple y doble en un ordinograma (03:40) |
| 4 | Un algoritmo debe escribir «Aprobado» si la nota es 5 o más, y «Suspenso» si no. ¿Qué estructura necesitas? | Una alternativa doble | Simple y doble en un ordinograma (03:40) |
| 5 | ¿Qué calcula la operación num módulo 2? | El resto de dividir num entre 2 | ¿Es par? El resto de dividir entre 2 (04:10) |
| 5 | ¿Cuánto vale 9 módulo 2 y qué indica? | 1: el número es impar | ¿Es par? El resto de dividir entre 2 (04:10) |
| 5 | ¿Cuánto vale 12 módulo 2 y qué indica? | 0: el número es par | ¿Es par? El resto de dividir entre 2 (04:10) |
| 6 | SI (num módulo 2 == 0) se hace ESCRIBIR("El número " + num + " es par"); SINO, ESCRIBIR("El número " + num + " es impar"). Si num vale 8, ¿qué sale? | El número 8 es par | ¿Es par? SI-SINO y concatenar varias veces (05:15) |
| 6 | SI (num módulo 2 == 0) se hace ESCRIBIR("El número " + num + " es par"); SINO, ESCRIBIR("El número " + num + " es impar"). Si num vale 7, ¿qué sale? | El número 7 es impar | ¿Es par? SI-SINO y concatenar varias veces (05:15) |
| 6 | ¿Qué parte de la salida de ESCRIBIR("El número " + num + " es par") cambia según el número? | Solo el número, que es el valor de num | ¿Es par? SI-SINO y concatenar varias veces (05:15) |
| 7 | ¿Qué condición comprueba si un número n es divisible por m? | n módulo m == 0 | ¿n es divisible por m? (06:25) |
| 7 | El algoritmo comprueba SI (n módulo m == 0). Con n = 20 y m = 4, ¿qué pasa? | El resto es 0: escribe que 20 es divisible entre 4 | ¿n es divisible por m? (06:25) |
| 7 | El algoritmo comprueba SI (n módulo m == 0). Con n = 22 y m = 6, ¿qué pasa? | El resto es 4: entra en el SINO y dice que no es divisible | ¿n es divisible por m? (06:25) |
| 8 | SI (num1 == num2) escribe que son iguales. SINO, otro SI (num1 > num2) escribe que num1 es mayor que num2, y su SINO, que num1 es menor que num2. Con num1 = 5 y num2 = 6, ¿qué escribe? | Que 5 es menor que 6 | Comparar dos valores: ¿cuál es mayor? (08:47) |
| 8 | SI (num1 == num2) escribe que son iguales. SINO, otro SI (num1 > num2) escribe que num1 es mayor que num2, y su SINO, que num1 es menor que num2. Con num1 = 9 y num2 = 4, ¿qué escribe? | Que 9 es mayor que 4 | Comparar dos valores: ¿cuál es mayor? (08:47) |
| 8 | En el algoritmo que compara dos números, ¿por qué el SI que mira cuál es mayor va dentro del SINO del primer SI? | Porque solo hay que mirar cuál es mayor si no son iguales | Comparar dos valores: ¿cuál es mayor? (08:47) |
