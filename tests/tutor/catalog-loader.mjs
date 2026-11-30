import { registerHooks } from 'node:module';

const catalogUrl = new URL('../../src/data/catalog.js', import.meta.url).href;

// El cargador de Cursos prohíbe las transcripciones porque no las necesita. El tutor sí:
// su modelo responde con el texto de la lección, así que esta prueba las permite y además
// da a `require` el significado que tiene en Metro (el catálogo carga las transcripciones con
// `require('./transcripts/….json')`, que Node no trae dentro de un módulo ES).
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === catalogUrl && specifier === './manifest.json') {
      // El catálogo se genera para Metro. Node necesita el tipo del JSON.
      const importAttributes = { type: 'json' };
      return { ...nextResolve(specifier, { ...context, importAttributes }), importAttributes };
    }
    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (url !== catalogUrl) return nextLoad(url, context);
    const resultado = nextLoad(url, context);
    const shim = "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\n";
    return { ...resultado, source: shim + resultado.source };
  },
});
