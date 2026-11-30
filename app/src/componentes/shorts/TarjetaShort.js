import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../../catalogo.js';
import { colores, medidas } from '../../tema.js';
import { Icono } from '../Icono.js';
// Sin extensión: así Metro elige VideoYouTube.web.js en el navegador.
import { VideoYouTube } from '../VideoYouTube';
import { nombreDelTipo } from './tipos.js';

/** Espacio reservado arriba para la barra fija (botón volver + marca 480). */
const ALTO_BARRA_SUPERIOR = 56;

/** Espera antes de pasar automáticamente al siguiente clip al terminar uno. */
const ESPERA_AUTO_SIGUIENTE_MS = 1500;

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
 *   onSiguiente?: () => void,
 * }} props
 */
export function TarjetaShort({ item, ancho, alto, margenes, activa, ultima, ocupado, onVerVideo, onTutor, onSiguiente }) {
  const altoVideo = Math.round((ancho * 9) / 16);
  const [terminado, setTerminado] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  // Cada vez que la tarjeta vuelve a ser la visible, el clip empieza de nuevo.
  useEffect(() => {
    setTerminado(false);
    setPausado(false);
  }, [activa]);

  // Al terminar un clip (si no es el último), pasa automáticamente al siguiente tras 1,5 s.
  useEffect(() => {
    if (!activa || !terminado || ultima || !onSiguiente) return undefined;
    const espera = setTimeout(() => onSiguiente(), ESPERA_AUTO_SIGUIENTE_MS);
    return () => clearTimeout(espera);
  }, [activa, terminado, ultima, onSiguiente]);

  const tramo = `${secondsToMMSS(item.start)}–${secondsToMMSS(item.end)}`;

  return (
    <View
      style={[
        estilos.tarjeta,
        {
          width: ancho,
          height: alto,
          paddingTop: margenes.top + ALTO_BARRA_SUPERIOR,
          paddingBottom: Math.max(margenes.bottom, 12) + 14,
        },
      ]}
    >
      <View pointerEvents="none" style={[estilos.mancha, { width: 300, height: 300, left: -110, bottom: alto * 0.12 }]} />
      <View pointerEvents="none" style={[estilos.mancha, { width: 220, height: 220, right: -80, top: 70 }]} />

      <View style={estilos.progreso}>
        <View style={estilos.barras} accessibilityLabel={`Clip ${item.clipIndex} de ${item.clipCount}`}>
          {Array.from({ length: item.clipCount }, (_, i) => (
            <View key={i} style={[estilos.barra, i < item.clipIndex && estilos.barraHecha]} />
          ))}
        </View>
        <Text style={estilos.contador}>{item.clipIndex}/{item.clipCount}</Text>
      </View>

      <View style={estilos.texto}>
        <View style={estilos.pildoraTipo}>
          <Text style={estilos.tipo}>{nombreDelTipo(item.kind).toUpperCase()}</Text>
        </View>
        <Text style={estilos.titulo} numberOfLines={3} accessibilityRole="header">{item.title}</Text>
        <Text style={estilos.motivo} numberOfLines={4}>{item.reason}</Text>
      </View>

      <View style={{ marginHorizontal: -medidas.hueco }}>
        {activa ? (
          <View style={{ position: 'relative' }}>
            <VideoYouTube
              key={vuelta}
              youtubeId={item.youtubeId}
              inicio={item.start}
              fin={item.end}
              reproducir={!terminado && !pausado}
              onAlternar={() => {
                if (terminado) {
                  setTerminado(false);
                  setPausado(false);
                  setVuelta((n) => n + 1);
                } else {
                  setPausado((p) => !p);
                }
              }}
              alto={altoVideo}
              onFin={() => setTerminado(true)}
            />
            {terminado ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => { setTerminado(false); setPausado(false); setVuelta((n) => n + 1); }}
                style={[estilos.veloTerminado, { height: altoVideo }]}
              >
                <View style={estilos.circuloGrande}>
                  <Icono nombre="refresh" tamano={24} color={colores.oscuro} grosor={2.2} />
                </View>
                <Text style={estilos.textoVelo}>{ultima ? 'Volver a ver' : 'Siguiente clip… (toca para repetir)'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={[estilos.miniatura, { height: altoVideo + 46 }]}>
            {item.youtubeId ? (
              <Image
                source={{ uri: `https://i.ytimg.com/vi/${item.youtubeId}/mqdefault.jpg` }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
            ) : null}
            <View style={[StyleSheet.absoluteFill, estilos.velo]}>
              <View style={estilos.circuloGrande}>
                <Icono nombre="play" tamano={24} color={colores.oscuro} estilo={{ marginLeft: 3 }} />
              </View>
            </View>
          </View>
        )}
      </View>

      <View style={estilos.pie}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={estilos.leccion} numberOfLines={2}>{item.lessonId} {item.lessonTitle}</Text>
          <Text style={estilos.detalle}>Clip {item.clipIndex} de {item.clipCount} · {tramo}</Text>
          <Text style={estilos.pista}>
            {ultima ? 'Es el último clip.' : 'Desliza hacia arriba para el siguiente.'}
          </Text>
        </View>
        <View style={estilos.rail}>
          <BotonCarril
            icono="chat"
            texto="Preguntar al tutor"
            cargando={ocupado === 'tutor'}
            desactivado={ocupado !== null}
            onPress={onTutor}
          />
          <BotonCarril
            icono="play"
            texto="Ver en el vídeo"
            cargando={ocupado === 'video'}
            desactivado={ocupado !== null}
            onPress={onVerVideo}
            primario
          />
        </View>
      </View>
    </View>
  );
}

/** Botón redondo con icono vectorial y texto debajo, como el carril del mockup. */
function BotonCarril({ icono, texto, onPress, cargando, desactivado, primario = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: desactivado, busy: cargando }}
      disabled={desactivado}
      onPress={onPress}
      style={({ pressed }) => [estilos.botonCarril, (pressed || (desactivado && !cargando)) && { opacity: 0.65 }]}
    >
      <View style={[estilos.circulo, primario && { backgroundColor: colores.primario }]}>
        {cargando ? (
          <ActivityIndicator color={primario ? colores.sobrePrimario : '#fff'} />
        ) : (
          <Icono
            nombre={icono}
            tamano={22}
            color={primario ? colores.sobrePrimario : '#FFFFFF'}
            grosor={2}
            estilo={icono === 'play' ? { marginLeft: 2 } : null}
          />
        )}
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
  mancha: { position: 'absolute', borderRadius: 999, backgroundColor: colores.primario, opacity: 0.13 },
  progreso: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barras: { flex: 1, flexDirection: 'row', gap: 4 },
  barra: { flex: 1, height: 3.5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraHecha: { backgroundColor: blanco },
  contador: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 30, textAlign: 'right' },
  texto: { gap: 8 },
  pildoraTipo: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(57, 254, 144, 0.16)',
  },
  tipo: { color: colores.primario, fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  titulo: { color: blanco, fontSize: 27, lineHeight: 31, fontWeight: '800', letterSpacing: -0.6 },
  motivo: { color: 'rgba(255,255,255,0.82)', fontSize: 15, lineHeight: 21 },
  miniatura: { backgroundColor: '#000', overflow: 'hidden' },
  velo: { alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.35)' },
  veloTerminado: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.5)' },
  circuloGrande: { width: 56, height: 56, borderRadius: 28, backgroundColor: blanco, alignItems: 'center', justifyContent: 'center' },
  textoVelo: { color: blanco, fontSize: 15, fontWeight: '600' },
  pie: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  leccion: { color: blanco, fontSize: 16, fontWeight: '700', lineHeight: 21 },
  detalle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontVariant: ['tabular-nums'] },
  pista: { color: 'rgba(255,255,255,0.52)', fontSize: 12, marginTop: 4 },
  rail: { gap: 16 },
  botonCarril: { width: 74, alignItems: 'center', gap: 6, minHeight: medidas.toque },
  circulo: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  textoBoton: { color: blanco, fontSize: 11.5, fontWeight: '700', textAlign: 'center', lineHeight: 14 },
});
