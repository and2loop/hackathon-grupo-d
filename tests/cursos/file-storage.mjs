import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Backend de las pruebas de Node con la misma API de clave-valor que AsyncStorage.
export function fileStorage(directory) {
  const filename = (key) => join(directory, Buffer.from(key).toString('base64url'));

  return {
    async getItem(key) {
      try {
        return await readFile(filename(key), 'utf8');
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async setItem(key, value) {
      const path = filename(key);
      await writeFile(`${path}.tmp`, value, 'utf8');
      await rename(`${path}.tmp`, path);
    },
    async removeItem(key) {
      await rm(filename(key), { force: true });
    },
  };
}
