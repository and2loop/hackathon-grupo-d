import { createHttpRecords } from '../almacenamiento/http.js';
import { academyApiPrivacy } from '../almacenamiento/privacy.js';

const ruta = '/perfil';
const ajustesIniciales = () => ({ localDisplayName: null, notificationsEnabled: false });

/**
 * @param {import('../almacenamiento/http.js').Enviar} enviar
 * @returns {import('./storage.js').ProfileStore}
 */
export function createHttpProfileStore(enviar) {
  const records = createHttpRecords(enviar);
  return {
    privacy: academyApiPrivacy,
    async read(studentId) {
      return (await records.read(studentId, ruta)) ?? ajustesIniciales();
    },

    async update(studentId, change) {
      const result = await records.update(studentId, ruta, (current) => {
        const ajustes = current ?? ajustesIniciales();
        const next = change(ajustes);
        return next === ajustes ? current : next;
      });
      return result ?? ajustesIniciales();
    },

    remove(studentId) {
      return records.remove(studentId, ruta);
    },
  };
}
