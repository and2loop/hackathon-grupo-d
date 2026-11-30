import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colores } from '../tema.js';
import { Boton } from './Boton.js';

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator size="large" color={colores.oscuro} />
      <Text style={estilos.texto}>{texto}</Text>
    </View>
  );
}

/** Error con mensaje en español y botón de reintento. */
export function ErrorConReintento({ error, onReintentar }) {
  return (
    <View style={estilos.centro}>
      <Text style={[estilos.texto, { color: colores.texto }]}>
        {error?.message ?? 'Algo ha fallado.'}
      </Text>
      {onReintentar ? <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} /> : null}
    </View>
  );
}

/** Marcador de una pantalla que aún no está hecha. Lo sustituye el hilo de esa pantalla. */
export function Pendiente({ nombre }) {
  return (
    <View style={estilos.centro}>
      <Text style={[estilos.texto, { fontSize: 17, color: colores.texto }]}>{nombre}</Text>
      <Text style={estilos.texto}>Pantalla en construcción.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, minHeight: 200 },
  texto: { fontSize: 15, color: colores.textoSuave, textAlign: 'center' },
});
