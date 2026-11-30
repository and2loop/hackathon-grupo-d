import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../../catalogo.js';
import { colores, medidas } from '../../tema.js';
import { ALTO_BARRA_FINA } from '../BarraVideo.js';
import { Icono } from '../Icono.js';
import { Pulsable } from '../movimiento.js';
// Sin extensión: así Metro elige VideoYouTube.web.js en el navegador.
import { VideoYouTube } from '../VideoYouTube';
import { nombreDelTipo } from './tipos.js';

/** Espacio reservado arriba para la barra fija (botón volver + marca 480). */
const ALTO_BARRA_SUPERIOR = 56;

/** Cuenta atrás visible antes de pasar solo al siguiente clip (se puede cancelar). */
const ESPERA_AUTO_SIGUIENTE_MS = 4000;
/** Con más clips que esto, las barritas no caben: se pinta una barra continua. */
const MAXIMO_BARRITAS = 12;

/**
 * Progreso del feed: una barrita por clip si son pocos; si no, una barra continua.
 * @param {{indice: number, total: number}} props  `indice` empieza en 1.
 */
function ProgresoFeed({ indice, total }) {
  if (total <= MAXIMO_BARRITAS) {
    return (
      <View style={estilos.barras}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[estilos.barra, i < indice && estilos.barraHecha]} />
        ))}
      </View>
    );
  }
  return (
    <View style={[estilos.barras, estilos.barra]}>
      <View style={[estilos.barraHecha, { width: `${(indice / total) * 100}%`, height: '100%', borderRadius: 3 }]} />
    </View>
  );
}

/**
 * Velo al acabar un clip: cuenta atrás de 4 s hasta el siguiente, con «Quedarme» para cancelarla
 * y «Repetir». En el último clip solo ofrece repetir.
 */
function VeloFinal({ alto, ultima, onRepetir, onSiguiente }) {
  const [cuentaAtras, setCuentaAtras] = useState(!ultima);
  const progreso = useRef(new Animated.Value(0)).current;
  // En una ref: la lista crea la función en cada pintado y eso no debe reiniciar la cuenta.
  const siguiente = useRef(onSiguiente);
  siguiente.current = onSiguiente;

  useEffect(() => {
    if (!cuentaAtras) return undefined;
    progreso.setValue(0);
    const animacion = Animated.timing(progreso, {
      toValue: 1,
      duration: ESPERA_AUTO_SIGUIENTE_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animacion.start(({ finished }) => { if (finished) siguiente.current?.(); });
    return () => animacion.stop();
  }, [cuentaAtras, progreso]);

  const ancho = progreso.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={[estilos.veloTerminado, { height: alto }]}>
      {cuentaAtras ? (
        <>
          <Text style={estilos.textoVelo}>Siguiente clip…</Text>
          <View style={estilos.cuenta}>
            <Animated.View style={[estilos.cuentaRelleno, { width: ancho }]} />
          </View>
          <View style={estilos.botonesVelo}>
            <Pulsable accessibilityRole="button" onPress={() => setCuentaAtras(false)} style={estilos.botonVelo}>
              <Text style={estilos.botonVeloTexto}>Quedarme</Text>
            </Pulsable>
            <Pulsable accessibilityRole="button" onPress={onSiguiente} style={[estilos.botonVelo, estilos.botonVeloPrimario]}>
              <Text style={[estilos.botonVeloTexto, { color: colores.sobrePrimario }]}>Ir ya</Text>
            </Pulsable>
          </View>
        </>
      ) : (
        <Pulsable accessibilityRole="button" accessibilityLabel="Volver a ver el clip" onPress={onRepetir} style={estilos.repetir}>
          <View style={estilos.circuloGrande}>
            <Icono nombre="refresh" tamano={24} color={colores.oscuro} grosor={2.2} />
          </View>
          <Text style={estilos.textoVelo}>Volver a ver</Text>
        </Pulsable>
      )}
    </View>
  );
}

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
        <View style={{ flex: 1 }} accessible accessibilityLabel={`Clip ${item.clipIndex} de ${item.clipCount}`}>
          <ProgresoFeed indice={item.clipIndex} total={item.clipCount} />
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
              <VeloFinal
                alto={altoVideo}
                ultima={ultima || !onSiguiente}
                onRepetir={() => { setTerminado(false); setPausado(false); setVuelta((n) => n + 1); }}
                onSiguiente={onSiguiente}
              />
            ) : null}
          </View>
        ) : (
          <View style={[estilos.miniatura, { height: altoVideo + ALTO_BARRA_FINA }]}>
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
    <Pulsable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: desactivado, busy: cargando }}
      disabled={desactivado}
      onPress={onPress}
      escala={0.92}
      style={[estilos.botonCarril, desactivado && !cargando && { opacity: 0.65 }]}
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
    </Pulsable>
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
  veloTerminado: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: 'rgba(0,0,0,0.62)' },
  cuenta: { width: 160, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  cuentaRelleno: { height: '100%', backgroundColor: colores.primario },
  botonesVelo: { flexDirection: 'row', gap: 10 },
  botonVelo: {
    minHeight: 44,
    minWidth: 110,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  botonVeloPrimario: { backgroundColor: colores.primario },
  botonVeloTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  repetir: { alignItems: 'center', gap: 8 },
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
