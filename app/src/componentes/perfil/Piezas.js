/**
 * Piezas propias de Perfil y sus ajustes. Las comunes (Grupo, Fila, Boton…) están en ../.
 */
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Boton } from '../Boton.js';
import { Icono } from '../Icono.js';
import { Baldosa } from '../Lista.js';
import { vibrar } from '../../haptica.js';

/** Oculta una pieza decorativa al lector de pantalla, sin avisos de React en el navegador. */
const OCULTO = Platform.OS === 'web'
  ? { 'aria-hidden': true }
  : { accessibilityElementsHidden: true, importantForAccessibility: 'no' };

/** Círculo con las iniciales del alumno (el `.av` verde 480 del mockup de Perfil). */
export function Avatar({ iniciales }) {
  return (
    <View style={[estilos.avatar, sombras.boton]} {...OCULTO}>
      <Text style={estilos.avatarTexto}>{iniciales}</Text>
    </View>
  );
}

/** Tarjeta nivelada con una cifra grande y su etiqueta («3 cursos»). */
export function Cifra({ valor, etiqueta, accesible }) {
  return (
    <View style={[estilos.cifra, sombras.tarjeta]} accessible accessibilityLabel={accesible ?? `${valor} ${etiqueta}`}>
      <Text style={estilos.cifraValor} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
      <Text style={estilos.cifraEtiqueta} numberOfLines={1}>{etiqueta}</Text>
    </View>
  );
}

/** Nota pequeña bajo un grupo (aclaraciones, avisos). */
export function Nota({ children, tono = 'suave' }) {
  return <Text style={[estilos.nota, tono === 'error' && { color: colores.error }]}>{children}</Text>;
}

/** Fila con interruptor, dentro de un Grupo. */
export function FilaInterruptor({ titulo, detalle, icono, tono = 'secundario', valor, onCambio, desactivado }) {
  return (
    <View style={estilos.filaInterruptor}>
      {icono ? <Baldosa icono={icono} tono={tono} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilos.filaTitulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.filaDetalle}>{detalle}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={titulo}
        value={valor}
        onValueChange={(nuevo) => { vibrar('seleccion'); onCambio(nuevo); }}
        disabled={desactivado}
        trackColor={{ true: colores.primarioTexto, false: colores.linea }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

/**
 * Confirmación dentro de la pantalla. `Alert.alert` no pinta botones en el navegador,
 * así que esto funciona igual en Expo Go y en web.
 */
export function Confirmacion({ titulo, texto, aviso, confirmar, onConfirmar, onCancelar, cargando }) {
  return (
    <View style={[estilos.confirmacion, sombras.tarjeta]} accessibilityRole="alert">
      <View style={estilos.confirmacionCabecera}>
        <View style={estilos.confirmacionIcono}>
          <Icono nombre="alert" tamano={20} color={colores.error} grosor={2.1} />
        </View>
        <Text style={estilos.confirmacionTitulo}>{titulo}</Text>
      </View>
      {texto ? <Text style={estilos.filaDetalle}>{texto}</Text> : null}
      {aviso ? <Text style={estilos.confirmacionAviso}>{aviso}</Text> : null}
      <View style={{ gap: 8, marginTop: 6 }}>
        <Boton titulo={confirmar} icono="trash" variante="peligro" onPress={onConfirmar} cargando={cargando} />
        <Boton titulo="Cancelar" variante="suave" onPress={onCancelar} desactivado={cargando} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: { fontSize: 24, fontWeight: '800', color: colores.sobrePrimario, letterSpacing: -0.5 },
  cifra: {
    flex: 1,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    paddingVertical: 15,
    paddingHorizontal: 12,
    gap: 3,
    minHeight: 78,
    justifyContent: 'center',
  },
  cifraValor: { fontSize: 24, fontWeight: '800', color: colores.texto, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  cifraEtiqueta: { ...letra.pequena, fontWeight: '500', color: colores.textoSuave },
  nota: { ...letra.pequena, color: colores.textoSuave, marginHorizontal: 4, lineHeight: 18 },
  filaInterruptor: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  filaTitulo: { fontSize: 16, fontWeight: '600', color: colores.texto },
  filaDetalle: { fontSize: 14, color: colores.textoSuave, lineHeight: 19 },
  confirmacion: {
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    borderWidth: 1.5,
    borderColor: colores.error,
    padding: 16,
    gap: 8,
  },
  confirmacionCabecera: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  confirmacionIcono: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colores.errorSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmacionTitulo: { flex: 1, fontSize: 17, fontWeight: '700', color: colores.texto },
  confirmacionAviso: { fontSize: 13, fontWeight: '600', color: colores.error, lineHeight: 18 },
});
