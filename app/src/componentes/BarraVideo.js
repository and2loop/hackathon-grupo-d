import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { secondsToMMSS } from '../catalogo.js';
import { vibrar } from '../haptica.js';
import { colores } from '../tema.js';
import { Icono } from './Icono.js';

/** Alto de la barra fina de Shorts: la tarjeta lo reserva bajo la miniatura. */
export const ALTO_BARRA_FINA = 32;
/** Alto de la barra normal (Lección y pantalla completa). */
export const ALTO_BARRA = 52;
/** El panel del volumen se cierra solo tras este tiempo sin tocarlo. */
const CIERRE_VOLUMEN_MS = 3500;

/**
 * Pista que se puede tocar o arrastrar. Devuelve la proporción (0–1) del punto tocado.
 * @param {{onProporcion: (p: number) => void, activa?: boolean, estilo?: any, etiqueta: string, children: any, valor?: number}} props
 */
function Pista({ onProporcion, activa = true, estilo, etiqueta, children, valor }) {
  const [ancho, setAncho] = useState(0);
  const mover = (x) => {
    if (!activa || ancho <= 0) return;
    onProporcion(Math.max(0, Math.min(1, x / ancho)));
  };
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={etiqueta}
      accessibilityValue={valor === undefined ? undefined : { min: 0, max: 100, now: Math.round(valor * 100) }}
      hitSlop={{ top: 8, bottom: 8 }}
      style={estilo}
      onLayout={({ nativeEvent }) => setAncho(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => activa}
      onMoveShouldSetResponder={() => activa}
      onResponderGrant={({ nativeEvent }) => mover(nativeEvent.locationX)}
      onResponderMove={({ nativeEvent }) => mover(nativeEvent.locationX)}
    >
      {children}
    </View>
  );
}

/** Botón de icono de la barra (volumen, pantalla completa). */
function BotonIcono({ icono, etiqueta, onPress, activo = false, tamano = 18 }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={() => { vibrar('seleccion'); onPress(); }}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={({ pressed }) => [estilos.icono, activo && estilos.iconoActivo, pressed && { transform: [{ scale: 0.88 }] }]}
    >
      <Icono nombre={icono} tamano={tamano} color={activo ? colores.primario : '#FFFFFF'} grosor={2} />
    </Pressable>
  );
}

/** Icono del altavoz según el volumen. */
function iconoVolumen(volumen, silencio) {
  if (silencio || volumen === 0) return 'volumeOff';
  return volumen < 50 ? 'volumeLow' : 'volume';
}

/**
 * Barra de reproducción común para móvil y web (`VideoYouTube.js` y `VideoYouTube.web.js`).
 *
 * Sustituye al slider nativo de YouTube para mantener la misma estética en Lección y Shorts y
 * evitar que el alumno adelante el vídeo más allá de lo que ya ha visto (o del tramo/apartado
 * abierto). Permite pausar/reanudar, volver atrás dentro de lo ya visto, cambiar el volumen y,
 * en Lección, ver el vídeo en pantalla completa.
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
 *   fina?: boolean,
 *   volumen?: number,
 *   silencio?: boolean,
 *   onVolumen?: (cambio: {volumen?: number, silencio?: boolean}) => void,
 *   onPantallaCompleta?: () => void,
 *   completa?: boolean,
 * }} props
 *   `fina`: versión de Shorts, más baja, con la pista de 3 px y sin el punto.
 *   `volumen` (0–100) + `silencio` + `onVolumen`: botón del altavoz; al tocarlo, la pista pasa a ser
 *   la del volumen durante unos segundos, sin mover nada de sitio.
 *   `onPantallaCompleta`: muestra el botón ⤢ (o ⤡ si `completa`).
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
  fina = false,
  volumen = 100,
  silencio = false,
  onVolumen,
  onPantallaCompleta,
  completa = false,
}) {
  const ultimoAviso = useRef(0);
  const temporizador = useRef(null);
  const cierreVolumen = useRef(null);
  const [avisoTope, setAvisoTope] = useState(false);
  const [panelVolumen, setPanelVolumen] = useState(false);

  // Los avisos se apagan solos; si la barra desaparece antes, se cancelan.
  useEffect(() => () => {
    clearTimeout(temporizador.current);
    clearTimeout(cierreVolumen.current);
  }, []);

  /** Abre (o mantiene abierto) el panel del volumen y programa su cierre. */
  function tocarVolumen() {
    setPanelVolumen(true);
    clearTimeout(cierreVolumen.current);
    cierreVolumen.current = setTimeout(() => setPanelVolumen(false), CIERRE_VOLUMEN_MS);
  }

  const duracion = Math.max(1, rangoFin - rangoInicio);
  const progreso = Math.max(0, Math.min(1, (actual - rangoInicio) / duracion));
  const alcanzado = Math.max(progreso, Math.min(1, (maximo - rangoInicio) / duracion));

  // En Shorts (rangoInicio > 0 y fin acotado) mostramos tiempo relativo al clip; en Lección, el segundo real.
  const esClip = rangoInicio > 0;
  const mostradoActual = esClip ? Math.max(0, actual - rangoInicio) : Math.max(0, actual);
  const mostradoTotal = esClip ? duracion : Math.max(0, rangoFin);

  function buscarProporcion(proporcion) {
    if (!permitirRetroceder || !onBuscar) return;
    const pedido = rangoInicio + proporcion * duracion;
    const tope = Math.max(rangoInicio, Math.min(rangoFin, maximo));
    if (pedido > tope + 1.5) {
      // No dejamos adelantar más allá de lo visto; avisamos de forma discreta.
      const ahora = Date.now();
      if (ahora - ultimoAviso.current > 1800) {
        ultimoAviso.current = ahora;
        vibrar('aviso');
        setAvisoTope(true);
        clearTimeout(temporizador.current);
        temporizador.current = setTimeout(() => setAvisoTope(false), 1600);
      }
      onBuscar(tope);
      return;
    }
    onBuscar(Math.max(rangoInicio, Math.min(pedido, tope)));
  }

  const nivel = silencio ? 0 : volumen / 100;

  return (
    <View style={[estilos.barra, fina && estilos.barraFina]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={reproduciendo ? 'Pausar vídeo' : 'Reproducir vídeo'}
        onPress={() => { vibrar('toque'); onAlternar?.(); }}
        hitSlop={fina ? { top: 10, bottom: 10, left: 12, right: 8 } : 6}
        style={({ pressed }) => [estilos.play, fina && estilos.playFino, pressed && { transform: [{ scale: 0.9 }] }]}
      >
        <Icono
          nombre={reproduciendo ? 'pause' : 'play'}
          tamano={fina ? 13 : 16}
          color="#FFFFFF"
          estilo={reproduciendo ? null : { marginLeft: 2 }}
        />
      </Pressable>

      <View style={estilos.centro}>
        {panelVolumen && onVolumen ? (
          <View style={estilos.filaVolumen}>
            <BotonIcono
              icono={silencio ? 'volumeOff' : 'volume'}
              etiqueta={silencio ? 'Activar el sonido' : 'Silenciar'}
              tamano={16}
              onPress={() => { tocarVolumen(); onVolumen({ silencio: !silencio }); }}
            />
            <Pista
              etiqueta="Volumen"
              valor={nivel}
              estilo={[estilos.zonaPista, fina && estilos.zonaPistaFina, { flex: 1 }]}
              onProporcion={(p) => {
                tocarVolumen();
                onVolumen({ volumen: Math.round(p * 100), silencio: p === 0 });
              }}
            >
              <View style={[estilos.pista, fina && estilos.pistaFina]}>
                <View style={[estilos.relleno, estilos.rellenoVolumen, { width: `${nivel * 100}%` }]} />
              </View>
              <View style={[estilos.punto, estilos.puntoVolumen, { left: `${nivel * 100}%` }]} />
            </Pista>
          </View>
        ) : (
          <Pista
            etiqueta="Progreso del vídeo"
            activa={permitirRetroceder}
            estilo={[estilos.zonaPista, fina && estilos.zonaPistaFina]}
            onProporcion={buscarProporcion}
          >
            <View style={[estilos.pista, fina && estilos.pistaFina]}>
              <View style={[estilos.alcanzado, { width: `${alcanzado * 100}%` }]} />
              <View style={[estilos.relleno, { width: `${progreso * 100}%` }]} />
            </View>
            {fina ? null : <View style={[estilos.punto, { left: `${progreso * 100}%` }]} />}
          </Pista>
        )}
        {avisoTope && !panelVolumen ? (
          <Text style={estilos.aviso} numberOfLines={1}>Puedes volver atrás, pero no adelantar</Text>
        ) : null}
      </View>

      <Text style={[estilos.tiempo, fina && estilos.tiempoFino]} numberOfLines={1}>
        {secondsToMMSS(mostradoActual)} / {secondsToMMSS(mostradoTotal)}
      </Text>

      {onVolumen ? (
        <BotonIcono
          icono={iconoVolumen(volumen, silencio)}
          etiqueta="Volumen"
          activo={panelVolumen}
          tamano={fina ? 16 : 18}
          onPress={() => {
            if (panelVolumen) {
              clearTimeout(cierreVolumen.current);
              setPanelVolumen(false);
            } else {
              tocarVolumen();
            }
          }}
        />
      ) : null}
      {onPantallaCompleta ? (
        <BotonIcono
          icono={completa ? 'shrink' : 'expand'}
          etiqueta={completa ? 'Salir de pantalla completa' : 'Ver en pantalla completa'}
          onPress={onPantallaCompleta}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: ALTO_BARRA,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#161818',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  barraFina: { minHeight: ALTO_BARRA_FINA, paddingVertical: 0, gap: 6, borderTopWidth: 0, backgroundColor: 'transparent' },
  play: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playFino: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'transparent' },
  icono: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconoActivo: { backgroundColor: 'rgba(57, 254, 144, 0.16)' },
  centro: { flex: 1, justifyContent: 'center', marginHorizontal: 4 },
  filaVolumen: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  zonaPista: { height: 36, justifyContent: 'center' },
  zonaPistaFina: { height: 26 },
  pista: {
    height: 5,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  pistaFina: { height: 3, borderRadius: 2 },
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
  rellenoVolumen: { backgroundColor: '#FFFFFF' },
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
  puntoVolumen: { backgroundColor: '#FFFFFF' },
  aviso: { position: 'absolute', bottom: -4, left: 0, right: 0, color: 'rgba(255,255,255,0.72)', fontSize: 11 },
  tiempo: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tiempoFino: { fontSize: 11, color: 'rgba(255,255,255,0.7)' },
});
