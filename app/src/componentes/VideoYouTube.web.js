import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { colores } from '../tema.js';

/**
 * Versión de `VideoYouTube` para el navegador (`npx expo start --web`). Metro la elige sola en
 * web por el sufijo `.web.js`; en el móvil se usa `VideoYouTube.js`.
 *
 * `react-native-youtube-iframe` no empaqueta en web (pide `react-native-web-webview`). Aquí se
 * usa directamente la API de iframes de YouTube (`https://www.youtube.com/iframe_api`), un script
 * que se carga al abrir el primer vídeo. No añade paquetes a `package.json`.
 *
 * Misma interfaz que en el móvil: `youtubeId`, `inicio`, `fin?`, `reproducir`, `onTiempo`,
 * `onFin`, `onEstado`, `alto?`, y con `ref`, `irA(segundos)` y `await tiempo()`.
 */

/** Nombres de estado de `react-native-youtube-iframe`, para que las pantallas no cambien. */
const estados = { '-1': 'unstarted', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'video cued' };

/** @type {Promise<any>|undefined} */
let promesaApi;

/** Carga una sola vez la API de iframes de YouTube y devuelve `window.YT`. */
function cargarApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!promesaApi) {
    promesaApi = new Promise((resolve, reject) => {
      const anterior = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        anterior?.();
        resolve(window.YT);
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        promesaApi = undefined;
        script.remove();
        reject(new Error('No se pudo cargar el reproductor de YouTube.'));
      };
      document.head.appendChild(script);
    });
  }
  return promesaApi;
}

export const VideoYouTube = forwardRef(function VideoYouTube(
  { youtubeId, inicio = 0, fin, reproducir = false, onTiempo, onFin, onEstado, alto },
  ref,
) {
  const { width } = useWindowDimensions();
  const altura = alto ?? Math.round((width * 9) / 16);
  const contenedor = useRef(null);
  const reproductor = useRef(null);
  const listo = useRef(false);
  const intervalo = useRef(null);

  // Lo último que pidió la pantalla, para leerlo desde los avisos del reproductor.
  const props = useRef({ reproducir, onTiempo, onFin, onEstado });
  props.current = { reproducir, onTiempo, onFin, onEstado };

  useImperativeHandle(ref, () => ({
    irA: (segundos) => { if (listo.current) reproductor.current.seekTo(segundos, true); },
    tiempo: async () => (listo.current ? reproductor.current.getCurrentTime() : 0) ?? 0,
  }), []);

  // Un reproductor por vídeo y tramo, como los parámetros iniciales del móvil.
  useEffect(() => {
    let cancelado = false;
    const pararIntervalo = () => {
      clearInterval(intervalo.current);
      intervalo.current = null;
    };

    cargarApi().then((YT) => {
      if (cancelado || !contenedor.current) return;
      const hueco = document.createElement('div');
      contenedor.current.replaceChildren(hueco);
      reproductor.current = new YT.Player(hueco, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        videoId: youtubeId,
        playerVars: {
          start: Math.floor(inicio),
          ...(fin === undefined ? {} : { end: Math.ceil(fin) }),
          rel: 0,
          playsinline: 1,
          autoplay: props.current.reproducir ? 1 : 0,
        },
        events: {
          onReady: () => {
            if (cancelado) return;
            listo.current = true;
            if (props.current.reproducir) reproductor.current.playVideo();
          },
          onStateChange: ({ data }) => {
            if (cancelado) return;
            const estado = estados[data] ?? String(data);
            if (estado === 'playing' && !intervalo.current) {
              intervalo.current = setInterval(() => {
                const segundos = reproductor.current?.getCurrentTime?.();
                if (typeof segundos === 'number') props.current.onTiempo?.(segundos);
              }, 5000);
            } else if (estado !== 'playing') {
              pararIntervalo();
            }
            props.current.onEstado?.(estado);
            if (estado === 'ended') props.current.onFin?.();
          },
        },
      });
    }).catch(() => {
      if (!cancelado) props.current.onEstado?.('error');
    });

    return () => {
      cancelado = true;
      listo.current = false;
      pararIntervalo();
      reproductor.current?.destroy?.();
      reproductor.current = null;
    };
  }, [youtubeId, inicio, fin]);

  // `reproducir` lo controla la pantalla, como en el móvil.
  useEffect(() => {
    if (!listo.current) return;
    const estado = reproductor.current.getPlayerState?.();
    if (reproducir && estado !== 1) reproductor.current.playVideo();
    if (!reproducir && estado === 1) reproductor.current.pauseVideo();
  }, [reproducir]);

  return (
    <View style={[estilos.marco, { height: altura }]}>
      {createElement('div', { ref: contenedor, style: { width: '100%', height: '100%' } })}
    </View>
  );
});

const estilos = StyleSheet.create({
  marco: { backgroundColor: colores.oscuro, overflow: 'hidden' },
});
