import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colores } from '../../tema.js';

/**
 * Anillo vectorial con el % de avance, como el del mockup de Cursos (`ring()`).
 * @param {{porcentaje: number, tamano?: number, grosor?: number}} props
 */
export function AnilloAvance({ porcentaje, tamano = 56, grosor = 5 }) {
  const valor = Math.round(Math.min(100, Math.max(0, porcentaje || 0)));
  const centro = tamano / 2;
  const radio = (tamano - grosor) / 2;
  const circunferencia = 2 * Math.PI * radio;
  const trazo = (valor / 100) * circunferencia;

  return (
    <View
      style={{ width: tamano, height: tamano }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${valor} % completado`}
    >
      <Svg width={tamano} height={tamano} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={centro}
          cy={centro}
          r={radio}
          fill="none"
          stroke={colores.linea}
          strokeWidth={grosor}
        />
        {valor > 0 ? (
          <Circle
            cx={centro}
            cy={centro}
            r={radio}
            fill="none"
            stroke={colores.primario}
            strokeWidth={grosor}
            strokeLinecap="round"
            strokeDasharray={`${trazo} ${circunferencia}`}
          />
        ) : null}
      </Svg>
      <View style={estilos.centro}>
        <Text style={[estilos.texto, { fontSize: Math.round(tamano * 0.25) }]}>{valor}%</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  texto: { fontWeight: '800', color: colores.texto, fontVariant: ['tabular-nums'] },
});
