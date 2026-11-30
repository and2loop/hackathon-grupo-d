import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { findSegment } from '../../catalogo.js';
import { irALeccion } from '../../navegacion.js';
import { colores, letra, medidas } from '../../tema.js';
import { fechaCorta, listaDeLecciones } from './util.js';

/**
 * «Tests anteriores»: fecha, nota y las preguntas falladas con su «Ver MM:SS».
 * @param {{intentos: Array<{id: string, createdAt: string, correctAnswers: number, evaluatedAnswers: number,
 *   percentage: number, lessonIds: string[], failed: Array<{questionId: string, prompt: string, lessonId: string,
 *   segmentId: string, reviewLabel: string|null}>}>}} props
 */
export function Historial({ intentos }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(null);

  if (intentos.length === 0) {
    return <Text style={estilos.vacio}>Aún no has hecho ningún test de repaso.</Text>;
  }

  function ver(fallo) {
    const tramo = findSegment(fallo.segmentId)?.segment;
    irALeccion(router, {
      lessonId: fallo.lessonId,
      positionSeconds: tramo?.start ?? 0,
      segmentTitle: tramo?.title,
    });
  }

  return (
    <View style={estilos.grupo}>
      {intentos.map((intento, i) => {
        const fallos = intento.failed.length;
        const sinFallos = fallos === 0;
        const desplegado = abierto === intento.id;
        const resumen = sinFallos
          ? 'Sin fallos'
          : fallos === 1 ? `Fallaste: ${intento.failed[0].prompt}` : `${fallos} fallos`;
        return (
          <View key={intento.id} style={i < intentos.length - 1 && estilos.separador}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: desplegado }}
              disabled={sinFallos}
              onPress={() => setAbierto(desplegado ? null : intento.id)}
              style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.6 }]}
            >
              <Text style={[estilos.nota, sinFallos && estilos.notaBien]}>
                {intento.correctAnswers}/{intento.evaluatedAnswers}
              </Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.titulo}>Repaso de {listaDeLecciones(intento.lessonIds)}</Text>
                <Text style={estilos.detalle} numberOfLines={desplegado ? undefined : 1}>
                  {fechaCorta(intento.createdAt)}. {resumen}
                </Text>
              </View>
              {sinFallos ? null : <Text style={estilos.flecha}>{desplegado ? '⌃' : '⌄'}</Text>}
            </Pressable>
            {desplegado ? (
              <View style={{ paddingBottom: 10, gap: 8 }}>
                {intento.failed.map((fallo) => (
                  <View key={fallo.questionId} style={estilos.fallo}>
                    <Text style={estilos.falloTexto}>{fallo.prompt}</Text>
                    {fallo.reviewLabel ? (
                      <Pressable accessibilityRole="button" onPress={() => ver(fallo)} style={estilos.enlace}>
                        <Text style={estilos.enlaceTexto}>▶ {fallo.reviewLabel}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  vacio: { ...letra.cuerpo, color: colores.textoSuave, marginLeft: 4 },
  grupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.linea },
  fila: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  nota: {
    minWidth: 52,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: colores.texto,
    backgroundColor: colores.fondo,
    overflow: 'hidden',
  },
  notaBien: { backgroundColor: colores.primario, color: colores.sobrePrimario },
  titulo: { fontSize: 16, fontWeight: '600', color: colores.texto },
  detalle: { fontSize: 14, color: colores.textoSuave },
  flecha: { fontSize: 18, color: colores.textoSuave },
  fallo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  falloTexto: { flex: 1, fontSize: 14, color: colores.texto },
  enlace: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colores.oscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enlaceTexto: { fontSize: 14, fontWeight: '700', color: colores.primario },
});
