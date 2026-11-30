/**
 * Modelo de demostración del tutor digital: extractivo, sin IA ni claves.
 *
 * Responde solo con lo que está en el catálogo (título, resumen y transcripción del tramo),
 * así que no puede inventar ni salirse del temario. Puntúa cada tramo con las palabras de la
 * pregunta y responde con el mejor. Cuando llegue la IA local, se inyecta otro modelo con la
 * misma interfaz en `createApiServer(db, { modelo })`.
 *
 * @module api/modelo-demo
 */

/** Palabras vacías del español (sin acentos, como salen de `palabras`): no aportan a la pregunta. */
const vacias = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'lo', 'de', 'del', 'al', 'y', 'o', 'u',
  'que', 'cual', 'cuales', 'como', 'cuando', 'donde', 'cuanto', 'cuantos', 'quien', 'quienes',
  'por', 'para', 'con', 'sin', 'sobre', 'entre', 'hasta', 'desde', 'en', 'a', 'es', 'son', 'ser',
  'esta', 'estan', 'se', 'su', 'sus', 'mi', 'tu', 'tus', 'tengo', 'puedo', 'puede', 'puedes', 'hay', 'este',
  'esto', 'ese', 'esa', 'eso', 'me', 'te', 'nos', 'les', 'le', 'ya', 'no', 'si', 'pero', 'mas',
  'muy', 'tan', 'todo', 'todos', 'cada', 'otro', 'otra', 'vez', 'mejor', 'claro', 'hola', 'gracias', 'favor', 'tutor',
  'ayuda', 'duda', 'dudas', 'pregunta', 'pregunto', 'explica', 'explicar', 'repetir', 'repetirlo', 'entiendo', 'sirve',
  'video', 'clase', 'leccion', 'curso', 'tema', 'minuto', 'ver',
]);

/**
 * Palabras con contenido de un texto, en minúsculas y sin acentos.
 * @param {string} texto
 * @returns {string[]}
 */
function palabras(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((palabra) => palabra.length > 2 && !vacias.has(palabra));
}

/**
 * Cuenta cuántas veces aparece cada palabra en una lista.
 * @param {string[]} lista
 * @returns {Map<string, number>}
 */
function recuento(lista) {
  const cuenta = new Map();
  for (const palabra of lista) cuenta.set(palabra, (cuenta.get(palabra) ?? 0) + 1);
  return cuenta;
}

/**
 * Modelo de demo del tutor: busca el tramo que más se parece a la pregunta y responde con él.
 * Recibe exactamente lo mismo que recibiría el modelo real: la lección, sus tramos con su
 * transcripción, la pregunta y los últimos mensajes. Nunca recibe el `studentId` ni el nombre.
 *
 * @typedef {{id: string, title: string, moduleTitle: string}} LessonContext
 * @typedef {{segmentId: string, title: string, explanation: string, start: number, end: number, texto: string}} Tramo
 * @typedef {{role: 'user'|'assistant', text: string}} Mensaje
 * @typedef {{lesson: LessonContext, tramos: Tramo[], texto: string, question: string, messages: Mensaje[]}} Entrada
 * @typedef {{text: string, segmentIds: string[]}} Salida
 *
 * @param {Entrada} entrada
 * @returns {Salida}
 */
export function crearModeloDemo() {
  /**
   * Puntúa los tramos con una lista de palabras y devuelve el mejor candidato.
   * @param {Tramo[]} tramos
   * @param {string[]} lista
   */
  function buscarTramo(tramos, lista) {
    const pregunta = recuento(lista);
    let mejor = null;
    let mejorPuntuacion = 0;
    let anclado = false;
    for (const tramo of tramos) {
      const titulo = recuento(palabras(tramo.title));
      const resumen = recuento(palabras(tramo.explanation));
      const cuerpo = recuento(palabras(tramo.texto));
      let puntuacion = 0;
      let tocado = false;
      for (const [palabra, veces] of pregunta) {
        if (titulo.get(palabra) || resumen.get(palabra)) tocado = true;
        puntuacion += veces * ((titulo.get(palabra) ? 3 : 0) + (resumen.get(palabra) ? 2 : 0) +
          Math.min(2, cuerpo.get(palabra) ?? 0));
      }
      if (puntuacion > mejorPuntuacion) {
        mejor = tramo;
        mejorPuntuacion = puntuacion;
        anclado = tocado;
      }
    }
    return { mejor, mejorPuntuacion, anclado };
  }

  return function modeloDemo({ tramos, question, messages }) {
    const actuales = palabras(question);
    let resultado = buscarTramo(tramos, actuales);

    // Solo recurrimos a la última pregunta del alumno si la actual es un seguimiento corto
    // sin palabras propias del temario (p. ej. «¿puedes repetirlo?»). Así una pregunta nueva
    // fuera de tema («¿Quién ganó el mundial?») no hereda el tramo del turno anterior.
    if ((!resultado.mejor || resultado.mejorPuntuacion < 2 || !resultado.anclado) && actuales.length <= 1) {
      const anteriores = messages.filter((mensaje) => mensaje.role === 'user').slice(-1);
      const conContexto = [...actuales, ...anteriores.flatMap((mensaje) => palabras(mensaje.text))];
      if (conContexto.length > actuales.length) resultado = buscarTramo(tramos, conContexto);
    }

    // Solo si la pregunta toca el título o el resumen de algún tramo: una palabra suelta de la
    // transcripción no basta, y así las preguntas fuera de tema no citan ningún tramo.
    if (!resultado.mejor || resultado.mejorPuntuacion < 2 || !resultado.anclado) {
      return {
        text: 'No encuentro esa duda en el temario de esta lección. Solo respondo sobre lo que se ' +
          'explica en el vídeo: prueba con otra pregunta o mira el tramo completo.',
        segmentIds: [],
      };
    }

    return {
      text: `${resultado.mejor.title}: ${resultado.mejor.explanation}`,
      segmentIds: [resultado.mejor.segmentId],
    };
  };
}
