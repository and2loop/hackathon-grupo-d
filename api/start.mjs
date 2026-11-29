import './catalog-loader.mjs';
import { abrirBaseDeDatosApi } from './base-de-datos.js';

const { createApiServer } = await import('./server.js');

const host = process.env.API_HOST ?? '127.0.0.1';
const port = Number(process.env.API_PORT ?? 3000);

const db = abrirBaseDeDatosApi();
const server = createApiServer(db);

server.once('close', () => db.close());
server.listen(port, host, () => {
  console.log(`API de 480 Academy en http://${host}:${server.address().port}`);
});
