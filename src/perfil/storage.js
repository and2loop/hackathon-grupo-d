import { asyncStoragePrivacy } from '../almacenamiento/privacy.js';

/** @typedef {{ localDisplayName: string|null, notificationsEnabled: boolean }} ProfileSettings */
/** @typedef {import('../cursos/storage.js').AsyncStorageBackend & {removeItem: (key: string) => Promise<void>}} AsyncStorageBackend */

/**
 * @typedef {Object} ProfileStore
 * @property {import('../almacenamiento/privacy.js').ProviderPrivacy} [privacy]
 * @property {(studentId: string) => Promise<ProfileSettings>} read
 * @property {(studentId: string, change: (current: ProfileSettings) => ProfileSettings) => Promise<ProfileSettings>} update
 * @property {(studentId: string) => Promise<boolean>} remove Devuelve si había un registro.
 */

/** @type {WeakMap<AsyncStorageBackend, Map<string, Promise<unknown>>>} */
const pendingByBackend = new WeakMap();

/** @param {AsyncStorageBackend} backend @returns {ProfileStore} */
export function createAsyncStorageProfileStore(backend) {
  let pending = pendingByBackend.get(backend);
  if (!pending) {
    pending = new Map();
    pendingByBackend.set(backend, pending);
  }

  /** @param {string} studentId */
  const keyFor = (studentId) => `@480-academy/perfil/v1:${JSON.stringify(studentId)}`;

  /** @param {string} key @returns {Promise<ProfileSettings>} */
  async function readEntry(key) {
    const value = await backend.getItem(key);
    if (value === null) return { localDisplayName: null, notificationsEnabled: false };

    const { localDisplayName, notificationsEnabled } = JSON.parse(value);
    if ((localDisplayName !== null && (typeof localDisplayName !== 'string' || !localDisplayName.trim())) ||
        typeof notificationsEnabled !== 'boolean') {
      throw new Error('El registro de Perfil tiene un formato inválido.');
    }
    return { localDisplayName, notificationsEnabled };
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
