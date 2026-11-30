import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colores, medidas } from '../../tema.js';
import { AnilloAvance } from './AnilloAvance.js';

/** % de avance de un resumen de curso (`completedLessons` de `totalLessons`). */
export function porcentajeDe(resumen) {
  return resumen.totalLessons ? (resumen.completedLessons / resumen.totalLessons) * 100 : 0;
}

/**
 * Cuadrícula de 2 columnas con una tarjeta por curso.
 * @param {{cursos: Array<{courseId: string, title: string, progressLabel: string, completedLessons: number, totalLessons: number}>, onAbrir: (courseId: string) => void}} props
 */
export function CuadriculaCursos({ cursos, onAbrir }) {
  const { width } = useWindowDimensions();
  // Ancho de la pantalla menos los márgenes (16 + 16) y el hueco entre columnas (12).
  const ancho = Math.floor((Math.min(width, 600) - medidas.hueco * 2 - 12) / 2);
  return (
    <View style={estilos.cuadricula}>
      {cursos.map((curso) => (
        <Pressable
          key={curso.courseId}
          accessibilityRole="button"
          accessibilityLabel={`${curso.title}. ${curso.progressLabel}. Abrir el temario`}
          onPress={() => onAbrir(curso.courseId)}
          style={({ pressed }) => [estilos.tarjeta, { width: ancho }, pressed && { opacity: 0.7 }]}
        >
          <AnilloAvance porcentaje={porcentajeDe(curso)} />
          <Text style={estilos.titulo} numberOfLines={3}>{curso.title}</Text>
          <Text style={estilos.detalle}>{curso.progressLabel}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 16,
    gap: 8,
    minHeight: 168,
  },
  titulo: { fontSize: 16, fontWeight: '700', color: colores.texto, marginTop: 4 },
  detalle: { fontSize: 14, color: colores.textoSuave },
});
