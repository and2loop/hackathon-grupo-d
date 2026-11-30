# Analítica anónima

Crea una sola cola por instalación y comparte la misma instancia con Lección. Usa el AsyncStorage de la app y un generador aleatorio de UUID v4, como `randomUUID` de Expo Crypto. El transporte recibe una solicitud sin sesión.

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { createAnalyticsService } from './src/analitica/index.js';
import { createLessonService } from './src/leccion/index.js';

const analytics = createAnalyticsService({
  storage: AsyncStorage,
  crearIdDeLote: randomUUID,
  async enviar({ method, path, body, headers }) {
    const controlador = new AbortController();
    const espera = setTimeout(() => controlador.abort(), 8000);
    try {
      const respuesta = await fetch(baseUrl + path, {
        method,
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controlador.signal,
      });
      return { status: respuesta.status, body: await respuesta.json() };
    } finally {
      clearTimeout(espera);
    }
  },
});
const lesson = createLessonService(courses, { analytics });
```

Pasa `lesson` al servicio de Test. El repaso se registra al resolver el destino del tramo. El salto se registra al completar por primera vez una lección con un test aprobado antes de terminar el vídeo. Si la interfaz registra los eventos de reproducción, usa `track` para `tramo_visto`, `tramo_saltado` y `short_visto`. El último usa el id del tramo que contiene el short. Vuelve a llamar a `flush()` al arrancar, al volver al primer plano y cuando vuelva la conexión. Maneja su rechazo para permitir el siguiente intento.

| Llamada | Devuelve |
| --- | --- |
| `analytics.track({ tipo, lessonId, segmentId?, questionId? })` | Una promesa que se cumple cuando el evento queda en la cola. Las acciones cercanas se agrupan antes del envío automático. |
| `analytics.flush()` | `{ guardados }` con los eventos confirmados en esa llamada. Los envía en lotes de hasta 50 y conserva los pendientes si falla la red. |

## Errores

| Código | Cuándo ocurre |
| --- | --- |
| `INVALID_EVENT` | El tipo, la lección, el tramo o la pregunta son incompatibles, o hay campos ajenos al contrato. |
| `QUEUE_ERROR` | Falló la lectura o escritura de la cola, o faltó un UUID v4 válido. |
| `SEND_ERROR` | El transporte falló o la API no confirmó el lote completo. |

## Datos, privacidad y coste

La cola conserva solo el tipo, la lección y el tramo si corresponde. Si un repaso llega con `questionId`, se usa para resolver el tramo y se descarta antes de guardar. Cada lote tiene un UUID aleatorio de un solo uso para que la API pueda reconocer un reintento tras perderse la respuesta. Envía las solicitudes sin cabecera de sesión. Los fallos los suma la API al corregir el intento autenticado, en la misma transacción que lo guarda. Las estadísticas consumen 0 € de inferencia.

## Cómo comprobarlo

```sh
node --import ./tests/cursos/catalog-loader.mjs --test tests/analitica/*.test.mjs
```

También puedes cargar la simulación y abrir el panel en el ordenador de la demo. [Instrucciones de la API](../../api/README.md#estadísticas-y-panel-de-tutores)
