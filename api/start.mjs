import './catalog-loader.mjs';
import { abrirBaseDeDatosApi } from './base-de-datos.js';

const { createApiServer } = await import('./server.js');
const { crearModeloDemo } = await import('./modelo-demo.js');
const { crearModeloResumenDemo } = await import('./modelo-resumen-demo.js');
const {
  MODELO_DEEPSEEK_POR_DEFECTO,
  conRespaldo,
  crearModeloResumenDeepSeek,
  crearModeloTutorDeepSeek,
} = await import('./modelo-deepseek.js');

const host = process.env.API_HOST ?? '127.0.0.1';
const port = Number(process.env.API_PORT ?? 3000);
const deepseekKey = process.env.DEEPSEEK_API_KEY?.trim();
const deepseekModel = process.env.DEEPSEEK_MODEL?.trim() || MODELO_DEEPSEEK_POR_DEFECTO;

const opciones = deepseekKey
  ? {
      modelo: conRespaldo(
        crearModeloTutorDeepSeek({ apiKey: deepseekKey, model: deepseekModel }),
        crearModeloDemo(),
        'tutor',
      ),
      modeloResumen: conRespaldo(
        crearModeloResumenDeepSeek({ apiKey: deepseekKey, model: deepseekModel }),
        crearModeloResumenDemo(),
        'resumen',
      ),
    }
  : {};

const db = abrirBaseDeDatosApi();
const server = createApiServer(db, opciones);
const firmaActiva = /^[a-fA-F0-9]{64}$/.test(process.env.CERTIFICADOS_CLAVE_CIFRADO ?? '');

server.once('close', () => db.close());
server.listen(port, host, () => {
  console.log(`API de 480 Academy en http://${host}:${server.address().port}`);
  console.log(
    deepseekKey
      ? `Tutor y resumen: DeepSeek (${deepseekModel}, con respaldo local)`
      : 'Tutor y resumen: modelo de demo (extractivo local)',
  );
  console.log(
    firmaActiva
      ? 'Certificados: firma Ed25519 activa (/empresa/verificar)'
      : 'Certificados: sin clave de cifrado (define CERTIFICADOS_CLAVE_CIFRADO para emitir)',
  );
});
