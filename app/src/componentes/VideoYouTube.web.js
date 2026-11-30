import { createElement, forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colores } from '../tema.js';
import { ALTO_BARRA, BarraVideo } from './BarraVideo.js';
import { Icono } from './Icono.js';
import { useVolumen } from './volumen.js';

/**
 * Versión de `VideoYouTube` para el navegador (`npx expo start --web`). Metro la elige sola en
 * web por el sufijo `.web.js`; en el móvil se usa `VideoYouTube.js`.
 *
 * Oculta los controles de YouTube (`controls: 0`, `disablekb: 1`), bloquea clics directos sobre
 * el iframe y usa la misma `BarraVideo` que el móvil para mantener estética y evitar adelantar
 * más allá de lo ya visto. No añade dependencias a `package.json`.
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
  { youtubeId, inicio = 0, fin, duracion, reproducir = false, onAlternar, onTiempo, onFin, onEstado, alto, pantallaCompleta = false },
  ref,
) {
  const { width, height } = useWindowDimensions();
  const [completa, setCompleta] = useState(false);
  // En pantalla completa, el vídeo ocupa todo menos la barra.
  const altura = completa ? height - ALTO_BARRA : alto ?? Math.round((width * 9) / 16);
  const raiz = useRef(null);
  const contenedor = useRef(null);
  const [{ volumen, silencio }, cambiarVolumen] = useVolumen();
  const volumenRef = useRef({ volumen, silencio });
  volumenRef.current = { volumen, silencio };
  const reproductor = useRef(null);
  const listo = useRef(false);
  const intervalo = useRef(null);
  const finEnviado = useRef(false);
  const ultimoGuardado = useRef(0);

  const esClip = fin !== undefined;
  const rangoInicio = esClip ? inicio : 0;
  const [duracionReal, setDuracionReal] = useState(duracion ?? (esClip ? fin : 0));
  const [reproduciendo, setReproduciendo] = useState(false);
  const [actual, setActual] = useState(inicio);
  const [maximo, setMaximo] = useState(inicio);
  const actualRef = useRef(inicio);
  actualRef.current = actual;

  // Lo último que pidió la pantalla, para leerlo desde los avisos del reproductor.
  const props = useRef({ reproducir, fin, onTiempo, onFin, onEstado });
  props.current = { reproducir, fin, onTiempo, onFin, onEstado };

  useEffect(() => {
    finEnviado.current = false;
    ultimoGuardado.current = 0;
    setActual(inicio);
    setMaximo(inicio);
    setDuracionReal(duracion ?? (esClip ? fin : 0));
  }, [youtubeId, inicio, fin, duracion, esClip]);

  const buscarA = useCallback((segundos, actualizarTope = false) => {
    const destino = Math.max(rangoInicio, segundos);
    if (listo.current) reproductor.current?.seekTo(destino, true);
    setActual(destino);
    if (actualizarTope) setMaximo((m) => Math.max(m, destino));
    if (fin !== undefined && destino < fin - 1) finEnviado.current = false;
  }, [rangoInicio, fin]);

  useImperativeHandle(ref, () => ({
    irA: (segundos) => buscarA(segundos, true),
    tiempo: async () => (listo.current ? reproductor.current?.getCurrentTime?.() : actualRef.current) ?? actualRef.current,
  }), [buscarA]);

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
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          rel: 0,
          playsinline: 1,
          autoplay: props.current.reproducir ? 1 : 0,
        },
        events: {
          onReady: () => {
            if (cancelado) return;
            listo.current = true;
            reproductor.current?.setVolume?.(volumenRef.current.volumen);
            if (volumenRef.current.silencio) reproductor.current?.mute?.();
            const d = reproductor.current?.getDuration?.();
            if (!esClip && !duracion && typeof d === 'number' && d > 0) setDuracionReal(d);
            if (props.current.reproducir) reproductor.current.playVideo();
          },
          onStateChange: ({ data }) => {
            if (cancelado) return;
            const estado = estados[data] ?? String(data);
            setReproduciendo(estado === 'playing');
            if (estado === 'playing' && !intervalo.current) {
              intervalo.current = setInterval(() => {
                const segundos = reproductor.current?.getCurrentTime?.();
                if (typeof segundos !== 'number' || Number.isNaN(segundos)) return;
                setActual(segundos);
                setMaximo((m) => (segundos > m ? segundos : m));

                if (props.current.fin !== undefined && segundos >= props.current.fin - 0.35 && !finEnviado.current) {
                  finEnviado.current = true;
                  pararIntervalo();
                  setReproduciendo(false);
                  props.current.onFin?.();
                  return;
                }

                const ahora = Date.now();
                if (ahora - ultimoGuardado.current >= 5000) {
                  ultimoGuardado.current = ahora;
                  props.current.onTiempo?.(segundos);
                }
              }, 500);
            } else if (estado !== 'playing') {
              pararIntervalo();
            }
            props.current.onEstado?.(estado);
            if (estado === 'ended' && !finEnviado.current) {
              finEnviado.current = true;
              props.current.onFin?.();
            }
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
  }, [youtubeId, inicio, fin, duracion, esClip]);

  // `reproducir` lo controla la pantalla, como en el móvil.
  useEffect(() => {
    if (!listo.current) return;
    const estado = reproductor.current.getPlayerState?.();
    if (reproducir && estado !== 1) reproductor.current.playVideo();
    if (!reproducir && estado === 1) reproductor.current.pauseVideo();
  }, [reproducir]);

  // El volumen es común a todos los vídeos.
  useEffect(() => {
    if (!listo.current) return;
    reproductor.current?.setVolume?.(volumen);
    if (silencio) reproductor.current?.mute?.();
    else reproductor.current?.unMute?.();
  }, [volumen, silencio]);

  // Pantalla completa del navegador sobre el reproductor y su barra; en el móvil, además, en horizontal.
  useEffect(() => {
    const alCambiar = () => {
      const activa = document.fullscreenElement === raiz.current && raiz.current !== null;
      setCompleta(activa);
      if (!activa) window.screen?.orientation?.unlock?.();
    };
    document.addEventListener('fullscreenchange', alCambiar);
    return () => document.removeEventListener('fullscreenchange', alCambiar);
  }, []);

  const alternarCompleta = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (raiz.current?.requestFullscreen) {
        await raiz.current.requestFullscreen();
        await window.screen?.orientation?.lock?.('landscape').catch(() => {});
      }
    } catch {
      // Sin permiso para pantalla completa: el vídeo sigue como estaba.
    }
  }, []);

  const rangoFin = esClip ? fin : Math.max(duracionReal, maximo, inicio + 1);
  const activoVisual = reproducir || reproduciendo;

  return (
    <View ref={raiz} style={[estilos.contenedor, completa && estilos.completa]}>
      <View style={[estilos.marco, { height: altura }]}>
        {createElement('div', {
          ref: contenedor,
          style: { width: '100%', height: '100%', pointerEvents: 'none' },
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={activoVisual ? 'Pausar vídeo' : 'Reproducir vídeo'}
          onPress={onAlternar}
          style={StyleSheet.absoluteFill}
        >
          {!activoVisual ? (
            <View style={estilos.pausaVelo}>
              <View style={estilos.playCentro}>
                <Icono nombre="play" tamano={24} color={colores.oscuro} estilo={{ marginLeft: 3 }} />
              </View>
            </View>
          ) : null}
        </Pressable>
      </View>

      <BarraVideo
        reproduciendo={activoVisual}
        actual={actual}
        maximo={maximo}
        rangoInicio={rangoInicio}
        rangoFin={rangoFin}
        permitirRetroceder
        onAlternar={onAlternar}
        onBuscar={(s) => buscarA(s, false)}
        fina={esClip}
        volumen={volumen}
        silencio={silencio}
        onVolumen={cambiarVolumen}
        completa={completa}
        onPantallaCompleta={pantallaCompleta ? alternarCompleta : undefined}
      />
    </View>
  );
});

const estilos = StyleSheet.create({
  contenedor: { backgroundColor: colores.oscuro, overflow: 'hidden' },
  completa: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  marco: { backgroundColor: colores.oscuro, overflow: 'hidden', position: 'relative' },
  pausaVelo: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCentro: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 6px 20px rgba(0, 0, 0, 0.35)',
  },
  playCentroIcono: { color: colores.primario, fontSize: 20, marginLeft: 3 },
});
