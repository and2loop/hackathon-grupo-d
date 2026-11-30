// El cargador de Cursos prohíbe las transcripciones porque no las necesita. El tutor sí: su
// modelo responde con el texto de la lección. Por eso estas pruebas usan el mismo cargador que
// arranca la API (`api/start.mjs`), y así comprueban lo que pasa de verdad en el servidor.
import '../../api/catalog-loader.mjs';
