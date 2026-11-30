import * as ScreenOrientation from 'expo-screen-orientation';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import { colores } from '../tema.js';
import { ALTO_BARRA, BarraVideo } from './BarraVideo.js';
import { Icono } from './Icono.js';
import { useVolumen } from './volumen.js';

/**
 * Puente para play, pausa y volumen. `react-native-youtube-iframe` 2.4.1 manda órdenes como JSON
 * (`{ eventName, meta }`), pero su página remota (`iframe_v2.html`) solo entiende textos sueltos
 * («playVideo»…) y no tiene volumen; además, en Android el mensaje llega a `document`, no a
 * `window`. Resultado: la app no podía pausar ni cambiar el volumen. Este script se inyecta en la
 * página y llama al reproductor directamente.
 */
const PUENTE_MENSAJES = `
  (function () {
    if (window.__puente480) return;
    window.__puente480 = true;
    function manejar(evento) {
      var orden;
      try { orden = typeof evento.data === 'string' ? JSON.parse(evento.data) : evento.data; } catch (e) { return; }
      var p = window.player;
      if (!orden || !orden.eventName || !p || !p.playVideo) return;
      var meta = orden.meta || {};
      switch (orden.eventName) {
        case 'playVideo': p.playVideo(); break;
        case 'pauseVideo': p.pauseVideo(); break;
        case 'muteVideo': p.mute(); break;
        case 'unMuteVideo': p.unMute(); break;
        case 'setVolume': if (typeof meta.volume === 'number') p.setVolume(meta.volume); break;
        case 'setPlaybackRate': if (meta.playbackRate) p.setPlaybackRate(meta.playbackRate); break;
      }
    }
    document.addEventListener('message', manejar);
    window.addEventListener('message', manejar);
  })();
  true;
`;

/** Gira la pantalla sin romper nada si el móvil no lo permite. */
function girar(orientacion) {
  ScreenOrientation.lockAsync(orientacion).catch(() => {});
}

/**
 * Reproductor de YouTube que empieza en un segundo concreto (y, si se pide, para en otro).
 * Oculta los controles de YouTube (`controls: false`) y pinta nuestra propia `BarraVideo` para
 * mantener la estética en Lección y Shorts y evitar que el alumno adelante más allá de lo ya visto.
 *
 * Toques: mientras no se ve el vídeo de verdad (antes del primer toque o durante un anuncio), los
 * toques llegan a YouTube, porque Android solo arranca el vídeo con un toque real dentro del
 * reproductor y así se puede pulsar «Saltar». Cuando el segundo avanza, nuestra capa tapa YouTube:
 * tocar el vídeo pausa o reanuda, y no se puede salir a la app de YouTube ni adelantar.
 *
 * Props:
 * - `youtubeId`, `inicio` (segundos), `fin?` (segundos, para shorts), `duracion?` (segundos)
 * - `reproducir` (boolean, controlado por la pantalla)
 * - `onAlternar?()`: al pulsar Play/Pausa sobre el vídeo o en la barra
 * - `onTiempo(segundos)`: cada ~5 s mientras se reproduce, para guardar el marcador
 * - `onFin()`: al terminar el vídeo (o al llegar a `fin`)
 * - `onEstado(estado)`: 'playing', 'paused', 'ended', 'buffering'…
 * - `alto?`: por defecto, 16:9 del ancho de la pantalla
 * - `onPantallaCompleta?(activa)`: muestra el botón ⤢ (Lección). Al pulsarlo, la pantalla gira a
 *   horizontal y el mismo reproductor ocupa toda la pantalla (no se recarga: no vuelven los
 *   anuncios). La pantalla que lo usa recibe `true` para ocultar su cabecera y su contenido.
 *
 * El volumen es común a todos los vídeos (`useVolumen`).
 *
 * Con `ref`: `ref.current.irA(segundos)` y `await ref.current.tiempo()`.
 */
export const VideoYouTube = forwardRef(function VideoYouTube(
  { youtubeId, inicio = 0, fin, duracion, reproducir = false, onAlternar, onTiempo, onFin, onEstado, alto, onPantallaCompleta },
  ref,
) {
  const reproductor = useRef(null);
  const { width, height } = useWindowDimensions();
  const [completa, setCompleta] = useState(false);
  // En pantalla completa, el vídeo ocupa todo el alto menos nuestra barra.
  const altura = completa ? height - ALTO_BARRA : alto ?? Math.round((width * 9) / 16);
  // La página de YouTube dibuja el vídeo a 16:9 del ancho: en horizontal hay que estrechar el
  // reproductor (y centrarlo) para que no se corte por abajo.
  const anchoVideo = completa ? Math.min(width, Math.round((altura * 16) / 9)) : undefined;
  const [{ volumen, silencio }, cambiarVolumen] = useVolumen();

  const esClip = fin !== undefined;
  const rangoInicio = esClip ? inicio : 0;
  const [duracionReal, setDuracionReal] = useState(duracion ?? (esClip ? fin : 0));
  const [reproduciendo, setReproduciendo] = useState(false);
  const [actual, setActual] = useState(inicio);
  const [maximo, setMaximo] = useState(inicio);

  /** `true` cuando el segundo avanza: se ve el vídeo y no un anuncio (ver arriba). */
  const [contenido, setContenido] = useState(false);
  const ultimoSegundo = useRef(null);
  const quieto = useRef(0);

  const finEnviado = useRef(false);
  const ultimoGuardado = useRef(0);
  const actualRef = useRef(inicio);
  actualRef.current = actual;

  // Al cambiar de vídeo o de tramo inicial, reiniciamos los contadores visuales.
  useEffect(() => {
    finEnviado.current = false;
    ultimoGuardado.current = 0;
    ultimoSegundo.current = null;
    setContenido(false);
    setActual(inicio);
    setMaximo(inicio);
    setDuracionReal(duracion ?? (esClip ? fin : 0));
  }, [youtubeId, inicio, fin, duracion, esClip]);

  const buscarA = useCallback((segundos, actualizarTope = false) => {
    const destino = Math.max(rangoInicio, segundos);
    reproductor.current?.seekTo(destino, true);
    setActual(destino);
    if (actualizarTope) setMaximo((m) => Math.max(m, destino));
    if (fin !== undefined && destino < fin - 1) finEnviado.current = false;
  }, [rangoInicio, fin]);

  useImperativeHandle(ref, () => ({
    irA: (segundos) => buscarA(segundos, true),
    tiempo: async () => (await reproductor.current?.getCurrentTime()) ?? actualRef.current,
  }), [buscarA]);

  // --- Pantalla completa: el mismo reproductor, girado y a pantalla entera --------------------
  const avisarCompleta = useRef(onPantallaCompleta);
  avisarCompleta.current = onPantallaCompleta;
  const cambiarCompleta = useCallback((activa) => {
    setCompleta(activa);
    girar(activa ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP);
    avisarCompleta.current?.(activa);
  }, []);

  // El botón «atrás» de Android sale de pantalla completa en vez de salir de la lección.
  useEffect(() => {
    if (!completa) return undefined;
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      cambiarCompleta(false);
      return true;
    });
    return () => suscripcion.remove();
  }, [completa, cambiarCompleta]);

  // Si la pantalla se cierra en horizontal, vuelve a vertical.
  const completaRef = useRef(completa);
  completaRef.current = completa;
  useEffect(() => () => {
    if (completaRef.current) {
      girar(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      avisarCompleta.current?.(false);
    }
  }, []);

  // Sondeo suave (500 ms) para nuestra barra y detección fiable de `fin`; `onTiempo` sigue cada 5 s.
  useEffect(() => {
    if (!reproduciendo) return undefined;
    const intervalo = setInterval(async () => {
      const segundos = await reproductor.current?.getCurrentTime?.();
      if (typeof segundos !== 'number' || Number.isNaN(segundos)) return;
      // Si el segundo no avanza mientras «se reproduce», es un anuncio: se deja tocar YouTube.
      if (ultimoSegundo.current !== null && Math.abs(segundos - ultimoSegundo.current) > 0.2) {
        quieto.current = 0;
        setContenido(true);
      } else if (ultimoSegundo.current !== null && ++quieto.current >= 3) {
        setContenido(false);
      }
      ultimoSegundo.current = segundos;
      setActual(segundos);
      setMaximo((m) => (segundos > m ? segundos : m));

      if (fin !== undefined && segundos >= fin - 0.35 && !finEnviado.current) {
        finEnviado.current = true;
        setReproduciendo(false);
        onFin?.();
        return;
      }

      const ahora = Date.now();
      if (onTiempo && ahora - ultimoGuardado.current >= 5000) {
        ultimoGuardado.current = ahora;
        onTiempo(segundos);
      }
    }, 500);
    return () => clearInterval(intervalo);
  }, [reproduciendo, fin, onFin, onTiempo]);

  const alListo = useCallback(async () => {
    if (!esClip && !duracion) {
      const d = await reproductor.current?.getDuration?.();
      if (typeof d === 'number' && d > 0) setDuracionReal(d);
    }
  }, [esClip, duracion]);

  const alCambiar = useCallback((estado) => {
    setReproduciendo(estado === 'playing');
    onEstado?.(estado);
    if (estado === 'ended' && !finEnviado.current) {
      finEnviado.current = true;
      onFin?.();
    }
  }, [onEstado, onFin]);

  const rangoFin = esClip ? fin : Math.max(duracionReal, maximo, inicio + 1);
  const activoVisual = reproducir || reproduciendo;

  return (
    <View style={[estilos.contenedor, completa && estilos.completa]}>
      <View style={[estilos.marco, { height: altura }, completa && estilos.marcoCompleto]}>
        <View style={completa ? { width: anchoVideo, height: altura } : StyleSheet.absoluteFill}>
          <YoutubePlayer
            ref={reproductor}
            height={altura}
            width={anchoVideo}
            videoId={youtubeId}
            play={reproducir}
            volume={volumen}
            mute={silencio}
            forceAndroidAutoplay
            onReady={alListo}
            onChangeState={alCambiar}
            webViewProps={{
              allowsInlineMediaPlayback: true,
              scrollEnabled: false,
              injectedJavaScriptBeforeContentLoaded: PUENTE_MENSAJES,
              injectedJavaScript: PUENTE_MENSAJES,
            }}
            initialPlayerParams={{
              start: Math.floor(inicio),
              ...(fin === undefined ? {} : { end: Math.ceil(fin) }),
              controls: false,
              rel: false,
              iv_load_policy: 3,
              preventFullScreen: true,
            }}
          />
        </View>
        {contenido ? (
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
        ) : null}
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
        onPantallaCompleta={onPantallaCompleta ? () => cambiarCompleta(!completa) : undefined}
      />
    </View>
  );
});

const estilos = StyleSheet.create({
  contenedor: { backgroundColor: colores.oscuro, overflow: 'hidden' },
  completa: { flex: 1, backgroundColor: '#000', justifyContent: 'flex-end' },
  marco: { backgroundColor: colores.oscuro, overflow: 'hidden', position: 'relative' },
  marcoCompleto: { backgroundColor: '#000', alignItems: 'center' },
  pausaVelo: {
    ...StyleSheet.absoluteFill,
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
});
