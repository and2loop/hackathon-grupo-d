import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import { colores } from '../tema.js';

/**
 * Reproductor de YouTube que empieza en un segundo concreto (y, si se pide, para en otro).
 * Es el reproductor de Lección y de Shorts. No procesa vídeo: solo abre el de YouTube.
 *
 * Props:
 * - `youtubeId`, `inicio` (segundos), `fin?` (segundos, para los shorts)
 * - `reproducir` (boolean, controlado por la pantalla)
 * - `onTiempo(segundos)`: cada ~5 s mientras se reproduce, para guardar el marcador
 * - `onFin()`: al terminar el vídeo (o al llegar a `fin`)
 * - `onEstado(estado)`: 'playing', 'paused', 'ended', 'buffering'…
 * - `alto?`: por defecto, 16:9 del ancho de la pantalla
 *
 * Con `ref`: `ref.current.irA(segundos)` y `await ref.current.tiempo()`.
 */
export const VideoYouTube = forwardRef(function VideoYouTube(
  { youtubeId, inicio = 0, fin, reproducir = false, onTiempo, onFin, onEstado, alto },
  ref,
) {
  const reproductor = useRef(null);
  const { width } = useWindowDimensions();
  const [reproduciendo, setReproduciendo] = useState(false);

  useImperativeHandle(ref, () => ({
    irA: (segundos) => reproductor.current?.seekTo(segundos, true),
    tiempo: async () => (await reproductor.current?.getCurrentTime()) ?? 0,
  }), []);

  useEffect(() => {
    if (!reproduciendo || !onTiempo) return undefined;
    const intervalo = setInterval(async () => {
      const segundos = await reproductor.current?.getCurrentTime();
      if (typeof segundos === 'number') onTiempo(segundos);
    }, 5000);
    return () => clearInterval(intervalo);
  }, [reproduciendo, onTiempo]);

  const alCambiar = useCallback((estado) => {
    setReproduciendo(estado === 'playing');
    onEstado?.(estado);
    if (estado === 'ended') onFin?.();
  }, [onEstado, onFin]);

  return (
    <View style={[estilos.marco, { height: alto ?? Math.round((width * 9) / 16) }]}>
      <YoutubePlayer
        ref={reproductor}
        height={alto ?? Math.round((width * 9) / 16)}
        videoId={youtubeId}
        play={reproducir}
        onChangeState={alCambiar}
        initialPlayerParams={{
          start: Math.floor(inicio),
          ...(fin === undefined ? {} : { end: Math.ceil(fin) }),
          rel: false,
          preventFullScreen: false,
        }}
      />
    </View>
  );
});

const estilos = StyleSheet.create({
  marco: { backgroundColor: colores.oscuro, overflow: 'hidden' },
});
