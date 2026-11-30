/**
 * Piezas propias de Perfil y sus ajustes. Las comunes (Grupo, Fila, Boton…) están en ../.
 */
import { StyleSheet, Switch, Text, View } from 'react-native';
import { colores, letra, medidas } from '../../tema.js';
import { Boton } from '../Boton.js';

/** Círculo con las iniciales del alumno. */
export function Avatar({ iniciales }) {
  return (
    <View style={estilos.avatar} accessibilityElementsHidden importantForAccessibility="no">
      <Text style={estilos.avatarTexto}>{iniciales}</Text>
    </View>
  );
}

/** Tarjeta con una cifra grande y su etiqueta («3 cursos»). */
export function Cifra({ valor, etiqueta, accesible }) {
  return (
    <View style={estilos.cifra} accessible accessibilityLabel={accesible ?? `${valor} ${etiqueta}`}>
      <Text style={estilos.cifraValor}>{valor}</Text>
      <Text style={estilos.cifraEtiqueta}>{etiqueta}</Text>
    </View>
  );
}

/** Nota pequeña bajo un grupo (aclaraciones, avisos). */
export function Nota({ children, tono = 'suave' }) {
  return <Text style={[estilos.nota, tono === 'error' && { color: colores.error }]}>{children}</Text>;
}

/** Fila con interruptor, dentro de un Grupo. */
export function FilaInterruptor({ titulo, detalle, valor, onCambio, desactivado }) {
  return (
    <View style={estilos.filaInterruptor}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilos.filaTitulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.filaDetalle}>{detalle}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={titulo}
        value={valor}
        onValueChange={onCambio}
        disabled={desactivado}
        trackColor={{ true: colores.acierto, false: colores.linea }}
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
    <View style={estilos.confirmacion} accessibilityRole="alert">
      <Text style={estilos.confirmacionTitulo}>{titulo}</Text>
      {texto ? <Text style={estilos.filaDetalle}>{texto}</Text> : null}
      {aviso ? <Text style={estilos.filaDetalle}>{aviso}</Text> : null}
      <View style={{ gap: 8, marginTop: 4 }}>
        <Boton titulo={confirmar} onPress={onConfirmar} cargando={cargando} />
        <Boton titulo="Cancelar" variante="secundario" onPress={onCancelar} desactivado={cargando} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colores.oscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: { fontSize: 24, fontWeight: '800', color: colores.primario },
  cifra: {
    flex: 1,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 2,
  },
  cifraValor: { ...letra.titulo, color: colores.texto },
  cifraEtiqueta: { ...letra.pequena, color: colores.textoSuave },
  nota: { ...letra.pequena, color: colores.textoSuave, marginHorizontal: 16 },
  filaInterruptor: {
    minHeight: medidas.toque,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  filaTitulo: { fontSize: 16, color: colores.texto },
  filaDetalle: { fontSize: 14, color: colores.textoSuave },
  confirmacion: {
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    borderWidth: 2,
    borderColor: colores.error,
    padding: medidas.hueco,
    gap: 6,
  },
  confirmacionTitulo: { ...letra.subtitulo, color: colores.texto },
});
