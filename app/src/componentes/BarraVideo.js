import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../catalogo.js';
import { colores } from '../tema.js';
import { Icono } from './Icono.js';

/**
 * Barra de reproducción común para móvil y web (`VideoYouTube.js` y `VideoYouTube.web.js`).
 *
 * Sustituye al slider nativo de YouTube para mantener la misma estética en Lección y Shorts y
 * evitar que el alumno adelante el vídeo más allá de lo que ya ha visto (o del tramo/apartado
 * abierto). Permite pausar/reanudar y volver atrás dentro de lo ya visto.
 *
 * @param {{
 *   reproduciendo: boolean,
 *   actual: number,
 *   maximo: number,
 *   rangoInicio: number,
 *   rangoFin: number,
 *   permitirRetroceder?: boolean,
 *   onAlternar?: () => void,
 *   onBuscar?: (segundos: number) => void,
 * }} props
 */
export function BarraVideo({
  reproduciendo,
  actual,
  maximo,
  rangoInicio,
  rangoFin,
  permitirRetroceder = true,
  onAlternar,
  onBuscar,
}) {
  const [ancho, setAncho] = useState(0);
  const ultimoAviso = useRef(0);
  const [avisoTope, setAvisoTope] = useState(false);

  const duracion = Math.max(1, rangoFin - rangoInicio);
  const progreso = Math.max(0, Math.min(1, (actual - rangoInicio) / duracion));
  const alcanzado = Math.max(progreso, Math.min(1, (maximo - rangoInicio) / duracion));

  // En Shorts (rangoInicio > 0 y fin acotado) mostramos tiempo relativo al clip; en Lección, el segundo real.
  const esClip = rangoInicio > 0;
  const mostradoActual = esClip ? Math.max(0, actual - rangoInicio) : Math.max(0, actual);
  const mostradoTotal = esClip ? duracion : Math.max(0, rangoFin);

  function moverConX(x) {
    if (!permitirRetroceder || !onBuscar || ancho <= 0) return;
    const proporcion = Math.max(0, Math.min(1, x / ancho));
    const pedido = rangoInicio + proporcion * duracion;
    const tope = Math.max(rangoInicio, Math.min(rangoFin, maximo));
    if (pedido > tope + 1.5) {
      // No dejamos adelantar más allá de lo visto; avisamos de forma discreta.
      const ahora = Date.now();
      if (ahora - ultimoAviso.current > 1800) {
        ultimoAviso.current = ahora;
        setAvisoTope(true);
        setTimeout(() => setAvisoTope(false), 1600);
      }
      onBuscar(tope);
      return;
    }
    onBuscar(Math.max(rangoInicio, Math.min(pedido, tope)));
  }

  return (
    <View style={estilos.barra}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={reproduciendo ? 'Pausar vídeo' : 'Reproducir vídeo'}
        onPress={onAlternar}
        hitSlop={8}
        style={({ pressed }) => [estilos.play, pressed && { opacity: 0.7 }]}
      >
        <Icono
          nombre={reproduciendo ? 'pause' : 'play'}
          tamano={14}
          color="#FFFFFF"
          estilo={reproduciendo ? null : { marginLeft: 2 }}
        />
      </Pressable>

      <View style={estilos.centro}>
        <View
          accessibilityRole="adjustable"
          accessibilityLabel="Progreso del vídeo"
          style={estilos.zonaPista}
          onLayout={({ nativeEvent }) => setAncho(nativeEvent.layout.width)}
          onStartShouldSetResponder={() => permitirRetroceder}
          onMoveShouldSetResponder={() => permitirRetroceder}
          onResponderGrant={({ nativeEvent }) => moverConX(nativeEvent.locationX)}
          onResponderMove={({ nativeEvent }) => moverConX(nativeEvent.locationX)}
        >
          <View style={estilos.pista}>
            <View style={[estilos.alcanzado, { width: `${alcanzado * 100}%` }]} />
            <View style={[estilos.relleno, { width: `${progreso * 100}%` }]} />
          </View>
          <View style={[estilos.punto, { left: `${progreso * 100}%` }]} />
        </View>
        {avisoTope ? (
          <Text style={estilos.aviso} numberOfLines={1}>Puedes volver atrás, pero no adelantar</Text>
        ) : null}
      </View>

      <Text style={estilos.tiempo}>
        {secondsToMMSS(mostradoActual)} / {secondsToMMSS(mostradoTotal)}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#161818',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  play: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playTexto: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  centro: { flex: 1, justifyContent: 'center' },
  zonaPista: { height: 28, justifyContent: 'center' },
  pista: {
    height: 5,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  alcanzado: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.34)',
  },
  relleno: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: colores.primario,
  },
  punto: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    backgroundColor: colores.primario,
    borderWidth: 2,
    borderColor: '#161818',
  },
  aviso: { color: 'rgba(255,255,255,0.72)', fontSize: 11, marginTop: -2 },
  tiempo: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    minWidth: 74,
    textAlign: 'right',
  },
});
