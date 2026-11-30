import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colores } from '../tema.js';
import { Boton } from './Boton.js';
import { Icono } from './Icono.js';

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator size="large" color={colores.primarioTexto} />
      <Text style={estilos.texto}>{texto}</Text>
    </View>
  );
}

/** Error con mensaje en español y botón de reintento. */
export function ErrorConReintento({ error, onReintentar }) {
  return (
    <View style={estilos.centro}>
      <View style={estilos.circulo}>
        <Icono nombre="alert" tamano={26} color={colores.error} grosor={2} />
      </View>
      <Text style={[estilos.texto, { color: colores.texto, fontWeight: '600' }]}>
        {error?.message ?? 'Algo ha fallado.'}
      </Text>
      {onReintentar ? (
        <Boton titulo="Reintentar" icono="refresh" variante="secundario" onPress={onReintentar} />
      ) : null}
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
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, minHeight: 220 },
  texto: { fontSize: 15, color: colores.textoSuave, textAlign: 'center', lineHeight: 21 },
  circulo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.errorSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
