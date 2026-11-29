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
});
