import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../../catalogo.js';
import { colores, medidas, sombras } from '../../tema.js';
import { Icono } from '../Icono.js';
import { Etiqueta } from '../Piezas.js';

/**
 * Miniatura ligera de YouTube (320×180, unos 10 KB): carga bien en 4G.
 * @param {string} youtubeId
 */
export function miniatura(youtubeId) {
  return `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`;
}

/**
 * Tarjeta grande del layout «Vídeo grande» de Inicio: miniatura 16:9 con botón de play,
 * marca de tiempo y barra de avance verde 480, y debajo título, detalles y botón CTA.
 *
 * @param {{
 *   youtubeId?: string|null,
 *   positionSeconds?: number,
 *   durationSeconds?: number,
 *   titulo: string,
 *   lineas: string[],
 *   etiqueta: string,
 *   insignia?: string,
 *   onPress: () => void,
 *   ocupado?: boolean,
 * }} props
 */
export function TarjetaVideo({
  youtubeId,
  positionSeconds = 0,
  durationSeconds,
  titulo,
  lineas,
  etiqueta,
  insignia,
  onPress,
  ocupado = false,
}) {
  const avance = durationSeconds ? Math.min(1, positionSeconds / durationSeconds) : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${etiqueta}. ${titulo}. ${lineas.join('. ')}`}
      accessibilityState={{ busy: ocupado, disabled: ocupado }}
      disabled={ocupado}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, sombras.tarjeta, (pressed || ocupado) && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}
    >
      <View style={estilos.video}>
        {youtubeId ? (
          <Image source={{ uri: miniatura(youtubeId) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <>
            <View pointerEvents="none" style={[estilos.mancha, estilos.manchaVerde]} />
            <View pointerEvents="none" style={[estilos.mancha, estilos.manchaCian]} />
          </>
        )}
        <View style={estilos.velo} />
        <View style={[estilos.play, sombras.flotante]}>
          <Icono nombre="play" tamano={24} color={colores.oscuro} estilo={{ marginLeft: 3 }} />
        </View>
        {durationSeconds ? (
          <View style={estilos.tiempoCaja}>
            <Text style={estilos.tiempo}>
              {secondsToMMSS(positionSeconds)} / {secondsToMMSS(durationSeconds)}
            </Text>
          </View>
        ) : null}
        <View style={estilos.barra}>
          <View style={[estilos.relleno, { width: `${avance * 100}%` }]} />
        </View>
      </View>
      <View style={estilos.texto}>
        {insignia ? <Etiqueta texto={insignia} tono="verde" icono="play" /> : null}
        <Text style={estilos.titulo} numberOfLines={2}>{titulo}</Text>
        <View style={{ gap: 2 }}>
          {lineas.map((linea, i) => (
            <Text key={linea} style={[estilos.detalle, i === 0 && estilos.detallePrincipal]} numberOfLines={2}>
              {linea}
            </Text>
          ))}
        </View>
        <View style={[estilos.boton, sombras.boton]}>
          <Icono nombre="play" tamano={16} color={colores.sobrePrimario} />
          <Text style={estilos.botonTexto}>{ocupado ? 'Abriendo…' : etiqueta}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: colores.superficie, borderRadius: 16, overflow: 'hidden' },
  video: {
    aspectRatio: 16 / 9,
    backgroundColor: colores.oscuro,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  mancha: { position: 'absolute', borderRadius: 999 },
  manchaVerde: { width: 180, height: 180, right: -40, top: -60, backgroundColor: colores.primario, opacity: 0.2 },
  manchaCian: { width: 120, height: 120, left: -30, bottom: -50, backgroundColor: colores.secundario, opacity: 0.16 },
  velo: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(17,17,20,0.28)' },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiempoCaja: {
    position: 'absolute',
    left: 12,
    bottom: 14,
    backgroundColor: 'rgba(17,17,20,0.68)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  tiempo: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.28)' },
  relleno: { height: '100%', backgroundColor: colores.primario },
  texto: { padding: 16, gap: 8 },
  titulo: { fontSize: 20, fontWeight: '800', color: colores.texto, letterSpacing: -0.3, lineHeight: 24 },
  detallePrincipal: { fontSize: 14, color: colores.texto, fontWeight: '500' },
  detalle: { fontSize: 13, color: colores.textoSuave, lineHeight: 18 },
  boton: {
    marginTop: 6,
    minHeight: medidas.toque,
    borderRadius: medidas.radioBoton,
    backgroundColor: colores.primario,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botonTexto: { fontSize: 16, fontWeight: '700', color: colores.sobrePrimario },
});
