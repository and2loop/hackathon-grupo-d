import './catalog-loader.mjs';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBaseDeDatos } from './base-de-datos.js';

const { createApiServer } = await import('./server.js');

const ruta = process.env.API_DATABASE ?? fileURLToPath(new URL('./datos/academia.sqlite', import.meta.url));
const host = process.env.API_HOST ?? '127.0.0.1';
const port = Number(process.env.API_PORT ?? 3000);

if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 });

const db = abrirBaseDeDatos(ruta);
const server = createApiServer(db);

server.once('close', () => db.close());
server.listen(port, host, () => {
  console.log(`API de 480 Academy en http://${host}:${server.address().port}`);
});
