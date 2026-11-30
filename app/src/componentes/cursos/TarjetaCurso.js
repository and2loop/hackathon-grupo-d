import { StyleSheet, Text, View } from 'react-native';
import { colores, medidas, sombras } from '../../tema.js';
import { Icono } from '../Icono.js';
import { Pulsable } from '../movimiento.js';
import { AnilloAvance } from './AnilloAvance.js';

/** % de avance de un resumen de curso (`completedLessons` de `totalLessons`). */
export function porcentajeDe(resumen) {
  return resumen.totalLessons ? (resumen.completedLessons / resumen.totalLessons) * 100 : 0;
}

/**
 * Tarjeta de ancho completo para cuando solo hay un curso: anillo grande, título, avance y
 * «Abrir temario». Así no queda media pantalla vacía.
 */
function TarjetaAncha({ curso, onAbrir }) {
  const avance = porcentajeDe(curso);
  return (
    <Pulsable
      accessibilityRole="button"
      accessibilityLabel={`${curso.title}. ${curso.progressLabel}. Abrir el temario`}
      onPress={() => onAbrir(curso.courseId)}
      escala={0.98}
      style={[estilos.ancha, sombras.tarjeta]}
    >
      <View style={estilos.anchaFila}>
        <AnilloAvance porcentaje={avance} tamano={72} grosor={6} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={estilos.anchaTitulo} numberOfLines={3}>{curso.title}</Text>
          <Text style={estilos.detalle} numberOfLines={2}>{curso.progressLabel}</Text>
        </View>
      </View>
      <View style={estilos.anchaPie}>
        <Text style={estilos.anchaAccion}>Abrir temario</Text>
        <Icono nombre="chev" tamano={16} color={colores.primarioTexto} grosor={2.4} />
      </View>
    </Pulsable>
  );
}

/**
 * Cuadrícula de 2 columnas con una tarjeta por curso (mockup 2, layout 2 · Cuadrícula).
 * Agrupa en pares con `flex: 1` para que nunca haya descuadres ni espacios sobrantes.
 * Con un solo curso, una tarjeta de ancho completo (el mockup dejaba la mitad derecha vacía).
 * @param {{cursos: Array<{courseId: string, title: string, progressLabel: string, completedLessons: number, totalLessons: number}>, onAbrir: (courseId: string) => void}} props
 */
export function CuadriculaCursos({ cursos, onAbrir }) {
  if (cursos.length === 1) return <TarjetaAncha curso={cursos[0]} onAbrir={onAbrir} />;
  const filas = [];
  for (let i = 0; i < cursos.length; i += 2) {
    filas.push(cursos.slice(i, i + 2));
  }

  return (
    <View style={estilos.cuadricula}>
      {filas.map((fila, idx) => (
        <View key={idx} style={estilos.fila}>
          {fila.map((curso) => {
            const avance = porcentajeDe(curso);
            return (
              <Pulsable
                key={curso.courseId}
                accessibilityRole="button"
                accessibilityLabel={`${curso.title}. ${curso.progressLabel}. Abrir el temario`}
                onPress={() => onAbrir(curso.courseId)}
                style={[estilos.tarjeta, sombras.tarjeta]}
              >
                <View style={estilos.arriba}>
                  <AnilloAvance porcentaje={avance} tamano={54} grosor={5} />
                  <Icono nombre="chev" tamano={16} color={colores.textoTenue} grosor={2.2} />
                </View>
                <Text style={estilos.titulo} numberOfLines={3}>{curso.title}</Text>
                <Text style={estilos.detalle} numberOfLines={2}>{curso.progressLabel}</Text>
              </Pulsable>
            );
          })}
          {fila.length === 1 ? <View style={estilos.hueco} /> : null}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  cuadricula: { gap: 12 },
  fila: { flexDirection: 'row', gap: 12 },
  tarjeta: {
    flex: 1,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 16,
    gap: 8,
    minHeight: 168,
    justifyContent: 'space-between',
  },
  hueco: { flex: 1 },
  arriba: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 },
  titulo: { fontSize: 16, fontWeight: '700', color: colores.texto, lineHeight: 20 },
  detalle: { fontSize: 13, color: colores.textoSuave, lineHeight: 18 },
  ancha: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 14 },
  anchaFila: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  anchaTitulo: { fontSize: 19, fontWeight: '800', color: colores.texto, lineHeight: 24, letterSpacing: -0.3 },
  anchaPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginBottom: -6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.linea,
  },
  anchaAccion: { fontSize: 15, fontWeight: '700', color: colores.primarioTexto },
});
