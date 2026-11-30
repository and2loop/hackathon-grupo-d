import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, letra, medidas, sombras } from '../tema.js';
import { Icono } from './Icono.js';
import { Pulsable, useProporcionAnimada } from './movimiento.js';

/**
 * Piezas visuales comunes del estilo «Agrupado»: tarjeta, título de sección, barra de progreso,
 * chip y etiqueta. Todas son solo presentación: no leen servicios.
 */

/**
 * Tarjeta blanca con esquinas de 14 y sombra casi invisible.
 * @param {{children: any, estilo?: any, onPress?: () => void, relleno?: number, etiqueta?: string}} props
 */
export function Tarjeta({ children, estilo, onPress, relleno = 16, etiqueta }) {
  const base = [estilos.tarjeta, sombras.tarjeta, { padding: relleno }, estilo];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pulsable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={onPress} escala={0.98} style={base}>
      {children}
    </Pulsable>
  );
}

/**
 * Título de sección (18, negrita), con una acción opcional a la derecha.
 * @param {{titulo: string, accion?: string, onAccion?: () => void}} props
 */
export function Seccion({ titulo, accion, onAccion }) {
  return (
    <View style={estilos.seccion}>
      <Text style={estilos.seccionTexto} accessibilityRole="header">{titulo}</Text>
      {accion && onAccion ? (
        <Pressable accessibilityRole="button" onPress={onAccion} hitSlop={10}>
          <Text style={estilos.seccionAccion}>{accion}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Barra de progreso fina y redondeada. El relleno crece con una animación corta.
 * Sobre fondo claro usa el verde reforzado (`colores.progreso`), que se ve al sol.
 * @param {{valor: number, alto?: number, color?: string, fondo?: string}} props  `valor` de 0 a 1.
 */
export function BarraProgreso({ valor, alto = 6, color = colores.progreso, fondo = colores.linea }) {
  const v = Math.max(0, Math.min(1, valor || 0));
  const animado = useProporcionAnimada(v);
  const ancho = animado.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View
      style={[estilos.barra, { height: alto, borderRadius: alto, backgroundColor: fondo }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
    >
      <Animated.View style={{ width: ancho, height: '100%', borderRadius: alto, backgroundColor: color }} />
    </View>
  );
}

/**
 * Chip seleccionable (píldora). Activo: grafito con texto blanco, como en el mockup.
 * @param {{texto: string, activo?: boolean, onPress?: () => void, icono?: string, desactivado?: boolean}} props
 */
export function Chip({ texto, activo = false, onPress, icono, desactivado = false }) {
  const color = activo ? '#FFFFFF' : colores.texto;
  return (
    <Pulsable
      accessibilityRole={onPress ? 'checkbox' : undefined}
      accessibilityState={onPress ? { checked: activo, disabled: desactivado } : undefined}
      disabled={!onPress || desactivado}
      onPress={onPress}
      haptica="seleccion"
      escala={0.94}
      hitSlop={6}
      style={[
        estilos.chip,
        activo ? estilos.chipActivo : estilos.chipInactivo,
        desactivado && { opacity: 0.4 },
      ]}
    >
      {icono ? <Icono nombre={icono} tamano={15} color={color} grosor={2.4} /> : null}
      <Text style={[estilos.chipTexto, { color }]}>{texto}</Text>
    </Pulsable>
  );
}

/** Colores de las etiquetas. */
const ETIQUETAS = {
  verde: { fondo: colores.primarioSuave, texto: colores.primarioTexto },
  gris: { fondo: colores.relleno, texto: colores.textoSuave },
  rojo: { fondo: colores.errorSuave, texto: colores.error },
  oscuro: { fondo: 'rgba(17,17,20,0.72)', texto: '#FFFFFF' },
  cian: { fondo: colores.secundarioSuave, texto: '#0A6B6D' },
};

/**
 * Etiqueta pequeña (insignia) con icono opcional: «En curso», «12:30», «8 preguntas»…
 * @param {{texto: string, tono?: keyof typeof ETIQUETAS, icono?: string}} props
 */
export function Etiqueta({ texto, tono = 'verde', icono }) {
  const t = ETIQUETAS[tono] ?? ETIQUETAS.verde;
  return (
    <View style={[estilos.etiqueta, { backgroundColor: t.fondo }]}>
      {icono ? <Icono nombre={icono} tamano={13} color={t.texto} grosor={2.4} /> : null}
      <Text style={[estilos.etiquetaTexto, { color: t.texto }]}>{texto}</Text>
    </View>
  );
}

/**
 * Aviso dentro de la pantalla (el «bad» del mockup del test): icono y texto sobre fondo suave.
 * @param {{texto: string, tono?: 'rojo'|'verde'|'gris', icono?: string, children?: any}} props
 */
export function Aviso({ texto, tono = 'rojo', icono = 'alert', children }) {
  const t = { rojo: ETIQUETAS.rojo, verde: ETIQUETAS.verde, gris: ETIQUETAS.gris }[tono] ?? ETIQUETAS.rojo;
  return (
    <View style={[estilos.aviso, { backgroundColor: t.fondo }]} accessibilityRole="alert">
      <Icono nombre={icono} tamano={20} color={t.texto} grosor={2.1} />
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={[estilos.avisoTexto, tono !== 'gris' && { color: colores.texto }]}>{texto}</Text>
        {children}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio },
  seccion: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 12 },
  seccionTexto: { ...letra.seccion, color: colores.texto },
  seccionAccion: { fontSize: 15, fontWeight: '600', color: colores.primarioTexto },
  barra: { overflow: 'hidden', width: '100%' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 15,
    borderRadius: 20,
  },
  chipActivo: { backgroundColor: colores.texto },
  chipInactivo: { backgroundColor: colores.superficie, borderWidth: 1.5, borderColor: colores.linea },
  chipTexto: { fontSize: 14, fontWeight: '700' },
  etiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  etiquetaTexto: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  aviso: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: 12 },
  avisoTexto: { fontSize: 15, fontWeight: '600', lineHeight: 20, color: colores.textoSuave },
});
