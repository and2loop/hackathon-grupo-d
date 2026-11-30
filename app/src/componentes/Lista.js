import { Pressable, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '../haptica.js';
import { colores, letra, medidas, sombras } from '../tema.js';
import { Icono } from './Icono.js';

/** Colores de la baldosa del icono de una fila. */
export const TONOS = {
  primario: { fondo: colores.primario, icono: colores.sobrePrimario },
  secundario: { fondo: colores.secundario, icono: colores.sobreSecundario },
  oscuro: { fondo: colores.oscuro, icono: colores.primario },
  suave: { fondo: colores.primarioSuave, icono: colores.primarioTexto },
  gris: { fondo: colores.fondo, icono: colores.texto },
  rojo: { fondo: colores.errorSuave, icono: colores.error },
};

/**
 * Baldosa cuadrada con un icono (el «th» del mockup).
 * @param {{icono: string, tono?: keyof typeof TONOS, tamano?: number}} props
 */
export function Baldosa({ icono, tono = 'primario', tamano = 36 }) {
  const t = TONOS[tono] ?? TONOS.primario;
  return (
    <View style={[estilos.baldosa, { width: tamano, height: tamano, borderRadius: tamano * 0.28, backgroundColor: t.fondo }]}>
      <Icono nombre={icono} tamano={Math.round(tamano * 0.56)} color={t.icono} grosor={2} />
    </View>
  );
}

/**
 * Grupo blanco con esquinas redondeadas, como las listas de iOS.
 * @param {{titulo?: string, pie?: string, children: any}} props  `pie`: nota gris bajo el grupo.
 */
export function Grupo({ titulo, pie, children }) {
  return (
    <View style={estilos.envoltorio}>
      {titulo ? <Text style={estilos.cabecera} accessibilityRole="header">{titulo}</Text> : null}
      <View style={[estilos.grupo, sombras.tarjeta]}>{children}</View>
      {pie ? <Text style={estilos.pie}>{pie}</Text> : null}
    </View>
  );
}

/**
 * Fila de un grupo. Si recibe `onPress`, se puede pulsar y muestra la flecha.
 * @param {{
 *   titulo: string,
 *   detalle?: string,
 *   derecha?: string|any,
 *   onPress?: () => void,
 *   ultima?: boolean,
 *   icono?: string,
 *   tono?: keyof typeof TONOS,
 *   izquierda?: any,
 *   destructiva?: boolean,
 *   lineasTitulo?: number,
 * }} props
 *   `icono` + `tono`: baldosa a la izquierda. `izquierda`: cualquier otra pieza a la izquierda.
 */
export function Fila({
  titulo,
  detalle,
  derecha,
  onPress,
  ultima = false,
  icono,
  tono,
  izquierda,
  destructiva = false,
  lineasTitulo,
}) {
  const contenido = (
    <View style={estilos.fila}>
      {izquierda ?? (icono ? <Baldosa icono={icono} tono={tono ?? 'primario'} /> : null)}
      <View style={[estilos.cuerpo, !ultima && estilos.separador]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[estilos.titulo, destructiva && { color: colores.error }]} numberOfLines={lineasTitulo}>
            {titulo}
          </Text>
          {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
        </View>
        {typeof derecha === 'string' ? <Text style={estilos.derecha}>{derecha}</Text> : derecha ?? null}
        {onPress ? <Icono nombre="chev" tamano={17} color={colores.textoTenue} grosor={2.2} /> : null}
      </View>
    </View>
  );
  if (!onPress) return contenido;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { vibrar('toque'); onPress(); }}
      style={({ pressed }) => pressed && { backgroundColor: 'rgba(17,17,20,0.04)' }}
    >
      {contenido}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  envoltorio: { gap: 8 },
  cabecera: { ...letra.seccion, color: colores.texto, marginTop: 8 },
  pie: { fontSize: 13, color: colores.textoSuave, marginHorizontal: 4, lineHeight: 18 },
  grupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, overflow: 'hidden' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  cuerpo: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingRight: 14,
  },
  baldosa: { alignItems: 'center', justifyContent: 'center' },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  titulo: { fontSize: 16, fontWeight: '600', color: colores.texto, lineHeight: 21 },
  detalle: { fontSize: 13, color: colores.textoSuave, lineHeight: 18 },
  derecha: { fontSize: 15, color: colores.textoSuave },
});
