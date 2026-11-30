/**
 * Reproductor del clip. En el móvil es el `VideoYouTube` común; en el navegador se usa
 * `Reproductor.web.js`, porque `react-native-youtube-iframe` no empaqueta en web
 * (pide `react-native-web-webview`, que no está instalado).
 */
export { VideoYouTube as Reproductor } from '../VideoYouTube.js';
