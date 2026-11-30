import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../../catalogo.js';
import { colores, medidas } from '../../tema.js';

/**
 * Miniatura ligera de YouTube (320×180, unos 10 KB): carga bien en 4G.
 * @param {string} youtubeId
 */
export function miniatura(youtubeId) {
  return `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`;
}

/**
 * Tarjeta grande del layout «Vídeo grande» de Inicio: miniatura con el botón de reproducir,
 * el minuto y la barra de avance, y debajo el título y los detalles. Toda la tarjeta se pulsa.
 *
 * @param {{
 *   youtubeId?: string|null,
 *   positionSeconds?: number,
 *   durationSeconds?: number,
 *   titulo: string,
 *   lineas: string[],
 *   etiqueta: string,
 *   onPress: () => void,
 *   ocupado?: boolean,
 * }} props
 */
export function TarjetaVideo({ youtubeId, positionSeconds = 0, durationSeconds, titulo, lineas, etiqueta, onPress, ocupado = false }) {
  const avance = durationSeconds ? Math.min(1, positionSeconds / durationSeconds) : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${etiqueta}. ${titulo}. ${lineas.join('. ')}`}
      accessibilityState={{ busy: ocupado, disabled: ocupado }}
      disabled={ocupado}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, (pressed || ocupado) && { opacity: 0.7 }]}
    >
      <View style={estilos.video}>
        {youtubeId ? (
          <Image source={{ uri: miniatura(youtubeId) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : null}
        <View style={estilos.velo} />
        <View style={estilos.play}>
          <Text style={estilos.playIcono}>▶</Text>
        </View>
        {durationSeconds ? (
          <Text style={estilos.tiempo}>
            {secondsToMMSS(positionSeconds)} / {secondsToMMSS(durationSeconds)}
          </Text>
        ) : null}
        <View style={estilos.barra}>
          <View style={[estilos.relleno, { width: `${avance * 100}%` }]} />
        </View>
      </View>
      <View style={estilos.texto}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {lineas.map((linea) => (
          <Text key={linea} style={estilos.detalle}>{linea}</Text>
        ))}
        <View style={estilos.boton}>
          <Text style={estilos.botonTexto}>{ocupado ? 'Abriendo…' : `▶  ${etiqueta}`}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, overflow: 'hidden' },
  video: { aspectRatio: 16 / 9, backgroundColor: colores.oscuro, justifyContent: 'center', alignItems: 'center' },
  velo: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.25)' },
  play: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcono: { fontSize: 24, color: colores.sobrePrimario, marginLeft: 4 },
  tiempo: {
    position: 'absolute',
    left: 12,
    bottom: 14,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: 'rgba(255,255,255,0.35)' },
  relleno: { height: '100%', backgroundColor: colores.primario },
  texto: { padding: 16, gap: 4 },
  titulo: { fontSize: 19, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: 14, color: colores.textoSuave },
  boton: {
    marginTop: 12,
    minHeight: medidas.toque,
    borderRadius: medidas.radioBoton,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonTexto: { fontSize: 17, fontWeight: '700', color: colores.sobrePrimario },
});
