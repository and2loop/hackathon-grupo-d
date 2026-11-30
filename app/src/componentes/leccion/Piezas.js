import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Boton } from '../Boton.js';
import { Icono } from '../Icono.js';

/**
 * Aviso de color arriba de la pantalla, con icono vectorial y botones opcionales.
 * @param {{tono?: 'repaso'|'error', texto: string, children?: any}} props
 */
export function Aviso({ tono = 'repaso', texto, children }) {
  const esError = tono === 'error';
  return (
    <View
      style={[estilos.aviso, esError ? estilos.avisoError : estilos.avisoRepaso]}
      accessibilityRole="alert"
    >
      <View style={estilos.avisoFila}>
        <Icono
          nombre={esError ? 'play' : 'checkCircle'}
          tamano={20}
          color={esError ? colores.error : colores.primarioTexto}
          grosor={2.1}
        />
        <Text style={estilos.avisoTexto}>{texto}</Text>
      </View>
      {children ? <View style={estilos.avisoBotones}>{children}</View> : null}
    </View>
  );
}

/**
 * Uno de los tres accesos de Lección (mockup 3, layout «Acciones»):
 * icono vectorial en verde oscuro sobre fondo suave, título y dato.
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
      style={({ pressed }) => [
        estilos.acceso,
        sombras.tarjeta,
        pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
        inactivo && { opacity: 0.45 },
      ]}
    >
      <View style={[estilos.accesoCirculo, inactivo && { backgroundColor: colores.fondo }]}>
        <Icono
          nombre={icono}
          tamano={20}
          color={inactivo ? colores.textoTenue : colores.primarioTexto}
          grosor={2.1}
        />
      </View>
      <Text style={estilos.accesoTitulo} numberOfLines={1}>{titulo}</Text>
      <Text style={estilos.accesoDato} numberOfLines={1}>{dato}</Text>
    </Pressable>
  );
}

/**
 * Tarjeta blanca con título, texto y un botón (como «¿Ya sabes esto?»).
 * @param {{titulo: string, texto: string, boton?: string, iconoBoton?: string, onPress?: () => void, variante?: 'primario'|'secundario', cargando?: boolean, desactivado?: boolean}} props
 */
export function Tarjeta({ titulo, texto, boton, iconoBoton, onPress, variante = 'primario', cargando, desactivado }) {
  return (
    <View style={[estilos.tarjeta, sombras.tarjeta]}>
      <Text style={estilos.tarjetaTitulo}>{titulo}</Text>
      <Text style={estilos.tarjetaTexto}>{texto}</Text>
      {boton ? (
        <Boton
          titulo={boton}
          icono={iconoBoton}
          onPress={onPress}
          variante={variante === 'secundario' ? 'suave' : variante}
          cargando={cargando}
          desactivado={desactivado}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  aviso: { borderRadius: medidas.radio, padding: 14, gap: 10 },
  avisoRepaso: { backgroundColor: colores.primarioSuave },
  avisoError: { backgroundColor: colores.errorSuave },
  avisoFila: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  avisoTexto: { flex: 1, ...letra.cuerpo, color: colores.texto, fontWeight: '600', lineHeight: 20 },
  avisoBotones: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  acceso: {
    flex: 1,
    minHeight: 106,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    paddingVertical: 14,
    paddingHorizontal: 8,
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accesoCirculo: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  accesoTitulo: { fontSize: 15, fontWeight: '700', color: colores.texto, textAlign: 'center' },
  accesoDato: { fontSize: 12, fontWeight: '500', color: colores.textoSuave, textAlign: 'center' },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 6 },
  tarjetaTitulo: { fontSize: 17, fontWeight: '700', color: colores.texto },
  tarjetaTexto: { ...letra.cuerpo, color: colores.textoSuave, lineHeight: 21, marginBottom: 8 },
});
