import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import YoutubePlayer from 'react-native-youtube-iframe';
import { colores } from '../tema.js';
import { ALTO_BARRA, BarraVideo } from './BarraVideo.js';
import { Icono } from './Icono.js';
import { useVolumen } from './volumen.js';

/** Gira la pantalla sin romper nada si el móvil no lo permite. */
function girar(orientacion) {
  ScreenOrientation.lockAsync(orientacion).catch(() => {});
}

/**
 * Pantalla completa en horizontal: un segundo reproductor en un `Modal` que empieza donde iba el
 * de la lección. Al salir, devuelve el segundo exacto y lo ya visto, y la pantalla vuelve a vertical.
 */
function PantallaCompleta({ props, inicio, maximo, onSalir }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const video = useRef(null);

  useEffect(() => {
    girar(ScreenOrientation.OrientationLock.LANDSCAPE);
    return () => girar(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  }, []);

  async function salir() {
    const segundos = await video.current?.tiempo?.().catch?.(() => null);
    onSalir(typeof segundos === 'number' ? segundos : inicio, video.current?.maximo?.() ?? maximo);
  }

  const ancho = width - insets.left - insets.right;
  const alto = height - ALTO_BARRA;
  return (
    <Modal visible animationType="fade" supportedOrientations={['landscape', 'portrait']} onRequestClose={salir} statusBarTranslucent>
      <StatusBar hidden />
      <View style={[estilos.completa, { paddingLeft: insets.left, paddingRight: insets.right }]}>
        <VideoYouTube
          {...props}
          ref={video}
          inicio={inicio}
          maximoInicial={maximo}
          alto={alto}
          ancho={ancho}
          completa
          onPantallaCompleta={salir}
        />
      </View>
    </Modal>
  );
}

/**
 * Reproductor de YouTube que empieza en un segundo concreto (y, si se pide, para en otro).
 * Oculta el slider nativo de YouTube (`controls: false`), bloquea toques directos sobre el
 * reproductor y pinta nuestra propia `BarraVideo` para mantener estética en Lección y Shorts
 * y evitar que el alumno adelante más allá de lo ya visto.
 *
 * Props:
 * - `youtubeId`, `inicio` (segundos), `fin?` (segundos, para shorts), `duracion?` (segundos)
 * - `reproducir` (boolean, controlado por la pantalla)
 * - `onAlternar?()`: al pulsar Play/Pausa sobre el vídeo o en la barra
 * - `onTiempo(segundos)`: cada ~5 s mientras se reproduce, para guardar el marcador
 * - `onFin()`: al terminar el vídeo (o al llegar a `fin`)
 * - `onEstado(estado)`: 'playing', 'paused', 'ended', 'buffering'…
 * - `alto?`: por defecto, 16:9 del ancho de la pantalla
 * - `pantallaCompleta?`: muestra el botón ⤢ (Lección). En Shorts no hace falta.
 *
 * El volumen es común a todos los vídeos (`useVolumen`).
 *
 * Con `ref`: `ref.current.irA(segundos)` y `await ref.current.tiempo()`.
 */
export const VideoYouTube = forwardRef(function VideoYouTube(propsVideo, ref) {
  const {
    youtubeId, inicio: inicioPedido = 0, fin, duracion, reproducir = false, onAlternar, onTiempo, onFin, onEstado, alto,
    pantallaCompleta = false,
    // Solo los usa el reproductor de pantalla completa.
    completa = false, ancho, maximoInicial, onPantallaCompleta,
  } = propsVideo;
  const reproductor = useRef(null);
  const { width } = useWindowDimensions();
  const altura = alto ?? Math.round((width * 9) / 16);
  const [{ volumen, silencio }, cambiarVolumen] = useVolumen();
  /** Al volver de pantalla completa, el reproductor se vuelve a montar en el segundo al que se llegó. */
  const [vuelta, setVuelta] = useState(null);
  const [enCompleta, setEnCompleta] = useState(false);
  const inicio = vuelta?.segundos ?? inicioPedido;

  const esClip = fin !== undefined;
  const rangoInicio = esClip ? inicio : 0;
  const [duracionReal, setDuracionReal] = useState(duracion ?? (esClip ? fin : 0));
  const [reproduciendo, setReproduciendo] = useState(false);
  const [actual, setActual] = useState(inicio);
  const [maximo, setMaximo] = useState(Math.max(inicio, maximoInicial ?? 0));
  const maximoRef = useRef(maximo);
  maximoRef.current = maximo;

  const finEnviado = useRef(false);
  const ultimoGuardado = useRef(0);
  const actualRef = useRef(inicio);
  actualRef.current = actual;

  // Al cambiar de vídeo o de tramo inicial, reiniciamos los contadores visuales.
  useEffect(() => {
    finEnviado.current = false;
    ultimoGuardado.current = 0;
    setVuelta(null);
    setActual(inicioPedido);
    setMaximo(Math.max(inicioPedido, maximoInicial ?? 0));
    setDuracionReal(duracion ?? (esClip ? fin : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId, inicioPedido, fin, duracion, esClip]);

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
    maximo: () => maximoRef.current,
  }), [buscarA]);

  /** Vuelve de pantalla completa: sigue en el segundo al que se llegó, con lo ya visto. */
  const alSalirDeCompleta = useCallback((segundos, maximoVisto) => {
    setEnCompleta(false);
    setActual(segundos);
    setMaximo((m) => Math.max(m, maximoVisto ?? 0, segundos));
    setVuelta((previa) => ({ segundos, n: (previa?.n ?? 0) + 1 }));
  }, []);

  // Sondeo suave (500 ms) para nuestra barra y detección fiable de `fin`; `onTiempo` sigue cada 5 s.
  useEffect(() => {
    if (!reproduciendo) return undefined;
    const intervalo = setInterval(async () => {
      const segundos = await reproductor.current?.getCurrentTime?.();
      if (typeof segundos !== 'number' || Number.isNaN(segundos)) return;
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
    <View style={estilos.contenedor}>
      <View style={[estilos.marco, { height: altura }, ancho ? { width: ancho } : null]}>
        {enCompleta ? (
          // Mientras se ve en pantalla completa, este reproductor se desmonta: así no suenan dos.
          <View style={[StyleSheet.absoluteFill, estilos.avisoCompleta]}>
            <Icono nombre="expand" tamano={22} color="rgba(255,255,255,0.7)" />
            <Text style={estilos.avisoCompletaTexto}>Viendo en pantalla completa</Text>
          </View>
        ) : (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <YoutubePlayer
            key={vuelta?.n ?? 0}
            ref={reproductor}
            height={altura}
            width={ancho}
            videoId={youtubeId}
            play={reproducir}
            volume={volumen}
            mute={silencio}
            forceAndroidAutoplay
            onReady={alListo}
            onChangeState={alCambiar}
            webViewProps={{ allowsInlineMediaPlayback: true, scrollEnabled: false }}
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
        )}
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
        onPantallaCompleta={completa ? onPantallaCompleta : pantallaCompleta ? () => { setReproduciendo(false); setEnCompleta(true); } : undefined}
      />

      {enCompleta ? (
        <PantallaCompleta
          props={propsVideo}
          inicio={actualRef.current}
          maximo={maximo}
          onSalir={alSalirDeCompleta}
        />
      ) : null}
    </View>
  );
});

const estilos = StyleSheet.create({
  contenedor: { backgroundColor: colores.oscuro, overflow: 'hidden' },
  completa: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  avisoCompleta: { alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#000' },
  avisoCompletaTexto: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600' },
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
