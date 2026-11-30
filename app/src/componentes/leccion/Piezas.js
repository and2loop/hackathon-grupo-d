import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, letra, medidas } from '../../tema.js';
import { Boton } from '../Boton.js';

/**
 * Aviso de color arriba de la pantalla, con botones opcionales.
 * @param {{tono?: 'repaso'|'error', texto: string, children?: any}} props
 */
export function Aviso({ tono = 'repaso', texto, children }) {
  return (
    <View style={[estilos.aviso, tono === 'error' ? estilos.avisoError : estilos.avisoRepaso]} accessibilityRole="alert">
      <Text style={estilos.avisoTexto}>{texto}</Text>
      {children ? <View style={estilos.avisoBotones}>{children}</View> : null}
    </View>
  );
}

/**
 * Uno de los tres accesos de Lección («Acciones»): icono, nombre y su dato.
 * @param {{icono: string, titulo: string, dato: string, onPress?: () => void, etiqueta: string}} props
 */
export function Acceso({ icono, titulo, dato, onPress, etiqueta }) {
  const inactivo = !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactivo }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [estilos.acceso, pressed && { opacity: 0.6 }, inactivo && { opacity: 0.45 }]}
    >
      <Text style={estilos.accesoIcono}>{icono}</Text>
      <Text style={estilos.accesoTitulo}>{titulo}</Text>
      <Text style={estilos.accesoDato}>{dato}</Text>
    </Pressable>
  );
}

/**
 * Tarjeta blanca con título, texto y un botón (como «¿Ya sabes esto?»).
 * @param {{titulo: string, texto: string, boton?: string, onPress?: () => void, variante?: 'primario'|'secundario', cargando?: boolean, desactivado?: boolean}} props
 */
export function Tarjeta({ titulo, texto, boton, onPress, variante = 'primario', cargando, desactivado }) {
  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.tarjetaTitulo}>{titulo}</Text>
      <Text style={estilos.tarjetaTexto}>{texto}</Text>
      {boton ? (
        <Boton titulo={boton} onPress={onPress} variante={variante} cargando={cargando} desactivado={desactivado} />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  aviso: { borderRadius: medidas.radio, padding: 14, gap: 10 },
  avisoRepaso: { backgroundColor: '#DDFEEB' },
  avisoError: { backgroundColor: '#FFE5E3' },
  avisoTexto: { ...letra.cuerpo, color: colores.texto, fontWeight: '600' },
  avisoBotones: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  acceso: {
    flex: 1,
    minHeight: 96,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 12,
    gap: 4,
    justifyContent: 'center',
  },
  accesoIcono: { fontSize: 20, color: colores.texto },
  accesoTitulo: { ...letra.subtitulo, color: colores.texto },
  accesoDato: { ...letra.pequena, color: colores.textoSuave },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 6 },
  tarjetaTitulo: { ...letra.subtitulo, color: colores.texto },
  tarjetaTexto: { ...letra.cuerpo, color: colores.textoSuave, marginBottom: 8 },
});
