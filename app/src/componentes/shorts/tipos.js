/**
 * Nombre en español de cada tipo de momento (`kind`) de los shorts del catálogo.
 * Los tipos están en `ShortKind` de `src/data/catalog.js`.
 */
const nombres = {
  rule: 'Regla',
  definition: 'Definición',
  pitfall: 'Error común',
  contrast: 'Diferencia',
  'worked-example': 'Ejemplo resuelto',
  why: 'Por qué',
  analogy: 'Analogía',
  takeaway: 'Idea clave',
};

/** @param {string} kind @returns {string} */
export function nombreDelTipo(kind) {
  return nombres[kind] ?? 'Clip';
}
