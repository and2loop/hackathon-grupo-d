import { createElement } from 'react';
import { View } from 'react-native';
import { colores } from '../../tema.js';

/**
 * Versión del reproductor para el navegador (solo para capturas y pruebas, la demo es en el móvil).
 * Pinta el iframe de YouTube entre `inicio` y `fin`. No avisa del fin del clip.
 * Mismas props que `VideoYouTube`: `youtubeId`, `inicio`, `fin`, `reproducir` y `alto`.
 */
export function Reproductor({ youtubeId, inicio = 0, fin, reproducir = false, alto }) {
  const parametros = new URLSearchParams({
    start: String(Math.floor(inicio)),
    ...(fin === undefined ? {} : { end: String(Math.ceil(fin)) }),
    autoplay: reproducir ? '1' : '0',
    rel: '0',
    playsinline: '1',
  });
  return (
    <View style={{ height: alto, backgroundColor: colores.oscuro }}>
      {createElement('iframe', {
        title: 'Clip de YouTube',
        src: `https://www.youtube-nocookie.com/embed/${youtubeId}?${parametros}`,
        style: { border: 0, width: '100%', height: '100%' },
        allow: 'autoplay; encrypted-media; picture-in-picture',
        allowFullScreen: true,
      })}
    </View>
  );
}
