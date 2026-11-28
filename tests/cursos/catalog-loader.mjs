import { registerHooks } from 'node:module';

const catalogUrl = new URL('../../src/data/catalog.js', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === catalogUrl && specifier === './manifest.json') {
      // Metro accepts this generated JSON import as is. Node requires its type.
      const importAttributes = { type: 'json' };
      return { ...nextResolve(specifier, { ...context, importAttributes }), importAttributes };
    }
    if (specifier.includes('/transcripts/')) {
      throw new Error('Cursos no necesita cargar transcripciones.');
    }
    return nextResolve(specifier, context);
  },
});
