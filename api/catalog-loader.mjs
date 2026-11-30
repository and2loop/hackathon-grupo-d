import { registerHooks } from 'node:module';

const catalogUrl = new URL('../src/data/catalog.js', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === catalogUrl && specifier === './manifest.json') {
      // El catálogo se genera para Metro. Node necesita el tipo del JSON.
      const importAttributes = { type: 'json' };
      return { ...nextResolve(specifier, { ...context, importAttributes }), importAttributes };
    }
    return nextResolve(specifier, context);
  },

  // El catálogo carga las transcripciones con `require('./transcripts/….json')`, como hace Metro.
  // Node no trae `require` dentro de un módulo ES, así que se lo damos. Lo necesita el tutor
  // digital, que manda al modelo el texto de la lección.
  load(url, context, nextLoad) {
    if (url !== catalogUrl) return nextLoad(url, context);
    const resultado = nextLoad(url, context);
    const shim = "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\n";
    return { ...resultado, source: shim + resultado.source };
  },
});
