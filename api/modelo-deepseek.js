/**
 * Modelos del tutor digital y del resumen semanal conectados a DeepSeek (`deepseek-chat`).
 *
 * La clave vive solo en la API (`DEEPSEEK_API_KEY`), nunca en la app ni en el repositorio.
 * Cumple el mismo contrato que `api/modelo-demo.js` y `api/modelo-resumen-demo.js`:
 * - al tutor solo llegan la lección, sus tramos, la pregunta limpia (sin email/teléfono/DNI) y
 *   los últimos 4 mensajes; nunca `studentId`, usuario ni nombre (SPEC §6);
 * - al resumen solo llegan el periodo y los recuentos anónimos de los 3 tramos más fallados.
 *
 * `deepseek-chat` (DeepSeek V3) se elige por ser rápido (~1–2 s) y muy económico (~0,0007 € por
 * pregunta con contexto acotado y salida JSON corta), mucho más barato que `deepseek-reasoner`.
 *
 * @module api/modelo-deepseek
 */

import { secondsToMMSS } from '../src/data/catalog.js';

export const MODELO_DEEPSEEK_POR_DEFECTO = 'deepseek-chat';
const URL_POR_DEFECTO = 'https://api.deepseek.com/chat/completions';
const ESPERA_MS_POR_DEFECTO = 15000;
/** Recorte de transcripción por tramo para mantener cada llamada rápida y barata. */
const MAX_TEXTO_TRAMO = 420;

/**
 * Llama al endpoint OpenAI-compatible de DeepSeek con límite de tiempo.
 * @param {object} params
 * @param {string} params.apiKey
 * @param {string} params.model
 * @param {string} params.url
 * @param {Array<{role: 'system'|'user'|'assistant', content: string}>} params.messages
 * @param {number} params.maxTokens
 * @param {boolean} [params.json]
 * @param {typeof fetch} params.fetchImpl
 * @param {number} params.timeoutMs
 * @returns {Promise<string>}
 */
async function completar({ apiKey, model, url, messages, maxTokens, json = false, fetchImpl, timeoutMs }) {
  const controlador = new AbortController();
  const espera = setTimeout(() => controlador.abort(), timeoutMs);
  try {
    const respuesta = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: controlador.signal,
    });
    if (!respuesta.ok) throw new Error(`DeepSeek HTTP ${respuesta.status}`);
    const datos = await respuesta.json();
    const contenido = datos?.choices?.[0]?.message?.content;
    if (typeof contenido !== 'string' || !contenido.trim()) throw new Error('Respuesta vacía de DeepSeek');
    return contenido.trim();
  } finally {
    clearTimeout(espera);
  }
}

/**
 * Extrae el JSON devuelto por el modelo, tolerando bloques ```json si aparecieran.
 * @param {string} texto
 */
function parsearJson(texto) {
  const limpio = texto.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(limpio);
}

/**
 * Crea el modelo del tutor digital usando DeepSeek.
 * @param {{apiKey: string, model?: string, url?: string, fetchImpl?: typeof fetch, timeoutMs?: number}} opciones
 * @returns {import('./tutor.js').ModeloTutor}
 */
export function crearModeloTutorDeepSeek({
  apiKey,
  model = MODELO_DEEPSEEK_POR_DEFECTO,
  url = URL_POR_DEFECTO,
  fetchImpl = fetch,
  timeoutMs = ESPERA_MS_POR_DEFECTO,
}) {
  return async function modeloTutorDeepSeek({ lesson, tramos, question, messages }) {
    const validos = new Set(tramos.map((t) => t.segmentId));
    const resumenTramos = tramos
      .map((t) => {
        const extracto = (t.texto ?? '').slice(0, MAX_TEXTO_TRAMO).trim();
        return `- [${t.segmentId}] (${secondsToMMSS(t.start)}–${secondsToMMSS(t.end)}) ${t.title}: ${t.explanation}` +
          (extracto ? `\n  Transcripción: ${extracto}` : '');
      })
      .join('\n');

    const sistema = [
      'Eres el tutor digital de 480 Academy para un curso de Java en español.',
      'Responde con claridad, en español, en 2 a 4 frases cortas y sin jerga innecesaria.',
      'REGLAS ESTRICTAS:',
      '1. Responde SOLO con lo que se explica en los tramos de esta lección. No inventes ni amplíes fuera del temario.',
      '2. Si la pregunta no está en esta lección o es ajena al curso (deportes, noticias, otra materia...), dilo con amabilidad y devuelve "segmentIds": [].',
      '3. Cuando sí esté en el temario, cita entre 1 y 2 "segmentIds" exactos de la lista de tramos que mejor lo explican.',
      '4. Devuelve SIEMPRE un único objeto JSON con exactamente estas dos claves: {"text": "tu respuesta", "segmentIds": ["id-tramo"]}.',
      '',
      `Lección actual: ${lesson.id} ${lesson.title}` + (lesson.moduleTitle ? ` (${lesson.moduleTitle})` : ''),
      'Tramos de la lección:',
      resumenTramos,
    ].join('\n');

    const historial = (messages ?? []).slice(-4).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.text,
    }));

    const crudo = await completar({
      apiKey,
      model,
      url,
      messages: [
        { role: 'system', content: sistema },
        ...historial,
        { role: 'user', content: question },
      ],
      maxTokens: 320,
      json: true,
      fetchImpl,
      timeoutMs,
    });

    const parsed = parsearJson(crudo);
    const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
    const segmentIds = Array.isArray(parsed?.segmentIds)
      ? [...new Set(parsed.segmentIds.filter((id) => typeof id === 'string' && validos.has(id)))].slice(0, 2)
      : [];
    return { text, segmentIds };
  };
}

/**
 * Crea el modelo del resumen semanal para tutores usando DeepSeek.
 * @param {{apiKey: string, model?: string, url?: string, fetchImpl?: typeof fetch, timeoutMs?: number}} opciones
 * @returns {import('./resumen.js').ModeloResumen}
 */
export function crearModeloResumenDeepSeek({
  apiKey,
  model = MODELO_DEEPSEEK_POR_DEFECTO,
  url = URL_POR_DEFECTO,
  fetchImpl = fetch,
  timeoutMs = ESPERA_MS_POR_DEFECTO,
}) {
  return async function modeloResumenDeepSeek({ periodo, tramos }) {
    const lista = tramos
      .map((t, i) => `${i + 1}. Lección «${t.lessonTitle}», tramo «${t.segmentTitle}» (${t.minuto}), ${t.cuenta} fallos. Resumen: ${t.resumen}`)
      .join('\n');

    const sistema = [
      'Eres un asistente para los tutores de 480 Academy.',
      'Redacta un resumen semanal muy breve (2 o 3 frases en español claro) con los tramos más fallados.',
      'Cita el título del tramo, su minuto y el número de fallos. No inventes causas ni datos que no estén en la lista.',
    ].join(' ');

    const text = await completar({
      apiKey,
      model,
      url,
      messages: [
        { role: 'system', content: sistema },
        { role: 'user', content: `Periodo: ${periodo.desde} a ${periodo.hasta}\nTramos más fallados:\n${lista}` },
      ],
      maxTokens: 220,
      fetchImpl,
      timeoutMs,
    });
    return { text };
  };
}

/**
 * Envuelve un modelo principal (p. ej. DeepSeek) con un respaldo local (extractivo) para que
 * la demo nunca falle si cae la red o se agota el saldo.
 * @template T
 * @param {T} principal
 * @param {T} respaldo
 * @param {string} nombre
 * @returns {T}
 */
export function conRespaldo(principal, respaldo, nombre) {
  return /** @type {any} */ (async (entrada) => {
    try {
      return await /** @type {any} */ (principal)(entrada);
    } catch (error) {
      console.warn(`[${nombre}] Fallo de DeepSeek (${error?.message ?? 'error'}); uso el modelo local de respaldo.`);
      return /** @type {any} */ (respaldo)(entrada);
    }
  });
}
