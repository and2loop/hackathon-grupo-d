// La app vive en `app/` y usa la lógica de `../src` (servicios y catálogo, con sus pruebas en Node).
// Metro tiene que vigilar la raíz del repo y buscar los paquetes en `app/node_modules`,
// porque los ficheros de `../src` importan AsyncStorage o Expo Crypto y ahí no hay node_modules.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [repoRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];

module.exports = config;
