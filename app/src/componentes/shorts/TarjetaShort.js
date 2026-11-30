import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../../catalogo.js';
import { colores, medidas } from '../../tema.js';
// Sin extensión: así Metro elige VideoYouTube.web.js en el navegador.
import { VideoYouTube } from '../VideoYouTube';
import { nombreDelTipo } from './tipos.js';

/** Espacio de arriba a la izquierda que ocupa el botón de volver (va fijo encima de la lista). */
export const HUECO_VOLVER = 64;

/**
 * Una tarjeta del feed a pantalla completa, con el texto arriba (mockup Shorts 1).
 * Solo la tarjeta activa monta el reproductor; las demás pintan una miniatura ligera.
 *
 * @param {{
 *   item: import('../../../../src/shorts/index.js').FeedItem,
 *   ancho: number, alto: number,
 *   margenes: {top: number, bottom: number},
 *   activa: boolean,
 *   ultima: boolean,
 *   ocupado: null|'video'|'tutor'|'otro',
 *   onVerVideo: () => void,
 *   onTutor: () => void,
 * }} props
 */
export function TarjetaShort({ item, ancho, alto, margenes, activa, ultima, ocupado, onVerVideo, onTutor }) {
  const altoVideo = Math.round((ancho * 9) / 16);
  const [terminado, setTerminado] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  // Cada vez que la tarjeta vuelve a ser la visible, el clip empieza de nuevo.
  useEffect(() => { setTerminado(false); }, [activa]);

  const tramo = `${secondsToMMSS(item.start)}–${secondsToMMSS(item.end)}`;

  return (
    <View style={[estilos.tarjeta, { width: ancho, height: alto, paddingTop: margenes.top + 8, paddingBottom: margenes.bottom + 12 }]}>
      <View pointerEvents="none" style={[estilos.mancha, { width: 300, height: 300, left: -110, bottom: alto * 0.12 }]} />
      <View pointerEvents="none" style={[estilos.mancha, { width: 220, height: 220, right: -80, top: 70 }]} />

      <View style={estilos.cabecera}>
        <View style={estilos.barras} accessibilityLabel={`Clip ${item.clipIndex} de ${item.clipCount}`}>
          {Array.from({ length: item.clipCount }, (_, i) => (
            <View key={i} style={[estilos.barra, i < item.clipIndex && estilos.barraHecha]} />
          ))}
        </View>
        <Text style={estilos.contador}>{item.clipIndex}/{item.clipCount}</Text>
      </View>

      <View style={estilos.texto}>
        <Text style={estilos.tipo}>{nombreDelTipo(item.kind).toUpperCase()}</Text>
        <Text style={estilos.titulo} numberOfLines={3} accessibilityRole="header">{item.title}</Text>
        <Text style={estilos.motivo} numberOfLines={4}>{item.reason}</Text>
      </View>

      <View style={{ height: altoVideo, marginHorizontal: -medidas.hueco }}>
        {activa ? (
          <>
            <VideoYouTube
              key={vuelta}
              youtubeId={item.youtubeId}
              inicio={item.start}
              fin={item.end}
              reproducir={!terminado}
              alto={altoVideo}
              onFin={() => setTerminado(true)}
            />
            {terminado ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => { setTerminado(false); setVuelta((n) => n + 1); }}
                style={[StyleSheet.absoluteFill, estilos.velo]}
              >
                <View style={estilos.circuloGrande}><Text style={estilos.iconoGrande}>↻</Text></View>
                <Text style={estilos.textoVelo}>Volver a ver</Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <View style={estilos.miniatura}>
            {item.youtubeId ? (
              <Image
                source={{ uri: `https://i.ytimg.com/vi/${item.youtubeId}/mqdefault.jpg` }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
            ) : null}
            <View style={[StyleSheet.absoluteFill, estilos.velo]}>
              <View style={estilos.circuloGrande}><Text style={estilos.iconoGrande}>{'▶︎'}</Text></View>
            </View>
          </View>
        )}
      </View>

      <View style={estilos.pie}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={estilos.leccion} numberOfLines={2}>{item.lessonId} {item.lessonTitle}</Text>
          <Text style={estilos.detalle}>Clip {item.clipIndex} de {item.clipCount} · {tramo}</Text>
          <Text style={estilos.pista}>
            {ultima ? 'Es el último clip.' : 'Desliza hacia arriba para el siguiente.'}
          </Text>
        </View>
        <View style={estilos.rail}>
          <BotonRedondo icono="?" texto="Preguntar al tutor" cargando={ocupado === 'tutor'} desactivado={ocupado !== null} onPress={onTutor} />
          <BotonRedondo icono={'▶︎'} texto="Ver en el vídeo" cargando={ocupado === 'video'} desactivado={ocupado !== null} onPress={onVerVideo} primario />
        </View>
      </View>
    </View>
  );
}

/** Botón redondo con su texto debajo, como el carril del mockup. */
function BotonRedondo({ icono, texto, onPress, cargando, desactivado, primario = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: desactivado, busy: cargando }}
      disabled={desactivado}
      onPress={onPress}
      style={({ pressed }) => [estilos.botonRedondo, (pressed || (desactivado && !cargando)) && { opacity: 0.6 }]}
    >
      <View style={[estilos.circulo, primario && { backgroundColor: colores.primario }]}>
        {cargando
          ? <ActivityIndicator color={primario ? colores.sobrePrimario : '#fff'} />
          : <Text style={[estilos.icono, primario && { color: colores.sobrePrimario }]}>{icono}</Text>}
      </View>
      <Text style={estilos.textoBoton}>{texto}</Text>
    </Pressable>
  );
}

const blanco = '#FFFFFF';
const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colores.oscuro,
    paddingHorizontal: medidas.hueco,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  mancha: { position: 'absolute', borderRadius: 999, backgroundColor: colores.primario, opacity: 0.12 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: medidas.toque, paddingLeft: HUECO_VOLVER - medidas.hueco },
  barras: { flex: 1, flexDirection: 'row', gap: 4 },
  barra: { flex: 1, height: 3, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.27)' },
  barraHecha: { backgroundColor: blanco },
  contador: { color: blanco, fontSize: 13, fontWeight: '700', minWidth: 28, textAlign: 'right' },
  texto: { gap: 8 },
  tipo: { alignSelf: 'flex-start', color: colores.primario, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  titulo: { color: blanco, fontSize: 28, lineHeight: 31, fontWeight: '700', letterSpacing: -0.5 },
  motivo: { color: 'rgba(255,255,255,0.82)', fontSize: 16, lineHeight: 22 },
  miniatura: { flex: 1, backgroundColor: '#000' },
  velo: { alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.35)' },
  circuloGrande: { width: 56, height: 56, borderRadius: 28, backgroundColor: blanco, alignItems: 'center', justifyContent: 'center' },
  iconoGrande: { fontSize: 22, color: colores.oscuro, marginLeft: 2 },
  textoVelo: { color: blanco, fontSize: 15, fontWeight: '600' },
  pie: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  leccion: { color: blanco, fontSize: 15, fontWeight: '700' },
  detalle: { color: 'rgba(255,255,255,0.82)', fontSize: 14 },
  pista: { color: 'rgba(255,255,255,0.55)', fontSize: 13, marginTop: 6 },
  rail: { gap: 14 },
  botonRedondo: { width: 76, alignItems: 'center', gap: 5, minHeight: medidas.toque },
  circulo: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  icono: { color: blanco, fontSize: 22, fontWeight: '700' },
  textoBoton: { color: blanco, fontSize: 12, fontWeight: '700', textAlign: 'center', lineHeight: 15 },
});
