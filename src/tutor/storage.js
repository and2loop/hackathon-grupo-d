import { asyncStoragePrivacy } from '../almacenamiento/privacy.js';

/** @typedef {{segmentId: string, seconds: number, label: string}} TutorCitation */
/** @typedef {{role: 'user'|'assistant', text: string, citations?: TutorCitation[]}} ChatMessage */
/** @typedef {{messages: ChatMessage[]}} Conversation */
/** @typedef {import('../cursos/storage.js').AsyncStorageBackend & {removeItem: (key: string) => Promise<void>}} AsyncStorageBackend */

/**
 * @typedef {Object} ConversationStore
 * @property {import('../almacenamiento/privacy.js').ProviderPrivacy} [privacy]
 * @property {(studentId: string) => Promise<Conversation>} read
 * @property {(studentId: string, change: (current: Conversation) => Conversation) => Promise<Conversation>} update
 * @property {(studentId: string) => Promise<boolean>} remove Devuelve si había conversación.
 */

/** @type {WeakMap<AsyncStorageBackend, Map<string, Promise<unknown>>>} */
const pendingByBackend = new WeakMap();

/**
 * Conversación con el tutor digital en el móvil (SPEC §5: «Las conversaciones con el tutor
 * digital siguen en el móvil»). La API solo guarda cuántos mensajes se han hecho hoy.
 * @param {AsyncStorageBackend} backend
 * @returns {ConversationStore}
 */
export function createAsyncStorageConversationStore(backend) {
  let pending = pendingByBackend.get(backend);
  if (!pending) {
    pending = new Map();
    pendingByBackend.set(backend, pending);
  }

  /** @param {string} studentId */
  const keyFor = (studentId) => `@480-academy/tutor/v1:${JSON.stringify(studentId)}`;

  /** @param {string} key @returns {Promise<Conversation>} */
  async function readEntry(key) {
    const value = await backend.getItem(key);
    if (value === null) return { messages: [] };

    const parsed = JSON.parse(value);
    if (!parsed || !Array.isArray(parsed.messages) ||
        !parsed.messages.every((mensaje) => mensaje && (mensaje.role === 'user' || mensaje.role === 'assistant') &&
          typeof mensaje.text === 'string')) {
      throw new Error('La conversación del tutor tiene un formato inválido.');
    }
    return parsed;
  }

  /** @template T @param {string} key @param {() => Promise<T>} run @returns {Promise<T>} */
  function enqueue(key, run) {
    const operation = (pending.get(key) ?? Promise.resolve()).then(run);
    const settled = operation.catch(() => {});
    pending.set(key, settled);
    return operation.finally(() => {
      if (pending.get(key) === settled) pending.delete(key);
    });
  }

  return {
    privacy: asyncStoragePrivacy,
    read(studentId) {
      return readEntry(keyFor(studentId));
    },

    update(studentId, change) {
      const key = keyFor(studentId);
      return enqueue(key, async () => {
        const current = await readEntry(key);
        const next = change(current);
        if (next !== current) await backend.setItem(key, JSON.stringify(next));
        return next;
      });
    },

    remove(studentId) {
      const key = keyFor(studentId);
      return enqueue(key, async () => {
        if (await backend.getItem(key) === null) return false;
        await backend.removeItem(key);
        return true;
      });
    },
  };
}
