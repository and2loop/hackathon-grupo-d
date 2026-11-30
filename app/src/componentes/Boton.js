import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colores, medidas, sombras } from '../tema.js';
import { Icono } from './Icono.js';
import { Pulsable } from './movimiento.js';

/** Colores de cada variante: fondo, texto y si lleva sombra. */
const VARIANTES = {
  /** Verde 480: la acción principal de la pantalla. */
  primario: { fondo: colores.primario, texto: colores.sobrePrimario, sombra: sombras.boton },
  /** Blanco con texto verde oscuro (el «btn2» del mockup Agrupado). */
  secundario: { fondo: colores.superficie, texto: colores.primarioTexto, sombra: sombras.tarjeta },
  /** Grafito de la marca. */
  oscuro: { fondo: colores.oscuro, texto: '#FFFFFF', sombra: null },
  /** Gris de relleno, para acciones discretas dentro de una tarjeta blanca. */
  suave: { fondo: colores.fondo, texto: colores.texto, sombra: null },
  /** Borrar o salir. */
  peligro: { fondo: colores.errorSuave, texto: colores.error, sombra: null },
  /** Solo texto. */
  texto: { fondo: 'transparent', texto: colores.primarioTexto, sombra: null },
};

/**
 * Botón grande, fácil de pulsar con el pulgar. Se hunde con un muelle y vibra suave al pulsarlo.
 * @param {{
 *   titulo: string,
 *   onPress: () => void,
 *   variante?: 'primario'|'secundario'|'oscuro'|'suave'|'peligro'|'texto',
 *   icono?: string,
 *   cargando?: boolean,
 *   desactivado?: boolean,
 *   compacto?: boolean,
 *   estilo?: any,
 *   etiqueta?: string,
 * }} props
 */
export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  icono,
  cargando = false,
  desactivado = false,
  compacto = false,
  estilo,
  etiqueta,
}) {
  const inactivo = desactivado || cargando;
  const v = VARIANTES[variante] ?? VARIANTES.primario;
  return (
    <Pulsable
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? titulo}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      onPress={onPress}
      disabled={inactivo}
      escala={0.96}
      style={[
        estilos.base,
        compacto && estilos.compacto,
        { backgroundColor: v.fondo },
        !inactivo && v.sombra,
        desactivado && { opacity: 0.45 },
        estilo,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={v.texto} />
      ) : (
        <View style={estilos.fila}>
          {icono ? <Icono nombre={icono} tamano={compacto ? 17 : 19} color={v.texto} grosor={2.1} /> : null}
          <Text style={[estilos.texto, compacto && estilos.textoCompacto, { color: v.texto }]} numberOfLines={2}>
            {titulo}
          </Text>
        </View>
      )}
    </Pulsable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: medidas.radioBoton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  compacto: { minHeight: medidas.toque, paddingHorizontal: 14 },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  texto: { fontSize: 16, fontWeight: '700', textAlign: 'center', letterSpacing: -0.1 },
  textoCompacto: { fontSize: 15 },
});
