import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colores } from '../../tema.js';
import { useNumeroAnimado } from '../movimiento.js';

/**
 * Anillo vectorial con el % de avance, como el del mockup de Cursos (`ring()`). El trazo se llena
 * con una animación corta y usa el verde reforzado, que se ve bien sobre blanco.
 *
 * El número va centrado sin depender del móvil: no crece con el tamaño de letra del sistema
 * (no cabría en el anillo) y en Android se quita el relleno extra de la fuente, que lo bajaba.
 * @param {{porcentaje: number, tamano?: number, grosor?: number}} props
 */
export function AnilloAvance({ porcentaje, tamano = 56, grosor = 5 }) {
  const valor = Math.round(Math.min(100, Math.max(0, porcentaje || 0)));
  const animado = useNumeroAnimado(valor);
  const centro = tamano / 2;
  const radio = (tamano - grosor) / 2;
  const circunferencia = 2 * Math.PI * radio;
  const trazo = (animado / 100) * circunferencia;
  const letra = Math.round(tamano * (valor === 100 ? 0.24 : 0.27));

  return (
    <View
      style={{ width: tamano, height: tamano }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${valor} % completado`}
    >
      <Svg width={tamano} height={tamano} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={centro} cy={centro} r={radio} fill="none" stroke={colores.linea} strokeWidth={grosor} />
        {animado > 0.5 ? (
          <Circle
            cx={centro}
            cy={centro}
            r={radio}
            fill="none"
            stroke={colores.progreso}
            strokeWidth={grosor}
            strokeLinecap="round"
            strokeDasharray={`${trazo} ${circunferencia}`}
          />
        ) : null}
      </Svg>
      <View style={estilos.centro} pointerEvents="none">
        <Text
          style={[estilos.texto, { fontSize: letra, lineHeight: Math.round(letra * 1.15) }]}
          allowFontScaling={false}
          numberOfLines={1}
        >
          {Math.round(animado)}
          <Text style={{ fontSize: Math.round(letra * 0.62) }}>%</Text>
        </Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  texto: {
    fontWeight: '800',
    color: colores.texto,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    ...Platform.select({ android: { includeFontPadding: false, textAlignVertical: 'center' }, default: {} }),
  },
});
