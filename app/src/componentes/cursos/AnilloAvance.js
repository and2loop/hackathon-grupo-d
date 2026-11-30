import { StyleSheet, Text, View } from 'react-native';
import { colores } from '../../tema.js';

/**
 * Anillo con el % de avance, como el del mockup de Cursos. Se dibuja con `View`
 * (dos semicírculos que giran) para no añadir `react-native-svg`.
 * @param {{porcentaje: number, tamano?: number, grosor?: number}} props
 */
export function AnilloAvance({ porcentaje, tamano = 56, grosor = 5 }) {
  const valor = Math.round(Math.min(100, Math.max(0, porcentaje || 0)));
  const media = tamano / 2;
  const aro = {
    position: 'absolute',
    top: 0,
    width: tamano,
    height: tamano,
    borderRadius: media,
    borderWidth: grosor,
    borderColor: colores.primario,
  };
  // De las 12 en el sentido de las agujas: la mitad derecha hasta el 50 %, la izquierda después.
  const giroDerecha = (Math.min(valor, 50) / 100) * 360;
  const giroIzquierda = (Math.max(0, valor - 50) / 100) * 360;

  return (
    <View
      style={{ width: tamano, height: tamano }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${valor} % completado`}
    >
      <View style={[aro, { left: 0, borderColor: colores.linea }]} />
      {valor > 0 ? (
        <View style={[estilos.recorte, { left: media, width: media, height: tamano }]}>
          <View style={[estilos.giro, { left: -media, width: tamano, height: tamano, transform: [{ rotate: `${giroDerecha}deg` }] }]}>
            <View style={[estilos.recorte, { left: 0, width: media, height: tamano }]}>
              <View style={[aro, { left: 0 }]} />
            </View>
          </View>
        </View>
      ) : null}
      {valor > 50 ? (
        <View style={[estilos.recorte, { left: 0, width: media, height: tamano }]}>
          <View style={[estilos.giro, { left: 0, width: tamano, height: tamano, transform: [{ rotate: `${giroIzquierda}deg` }] }]}>
            <View style={[estilos.recorte, { left: media, width: media, height: tamano }]}>
              <View style={[aro, { left: -media }]} />
            </View>
          </View>
        </View>
      ) : null}
      <View style={estilos.centro}>
        <Text style={[estilos.texto, { fontSize: Math.round(tamano * 0.26) }]}>{valor}%</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  recorte: { position: 'absolute', top: 0, overflow: 'hidden' },
  giro: { position: 'absolute', top: 0 },
  centro: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  texto: { fontWeight: '700', color: colores.texto },
});
