import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { findSegment } from '../../catalogo.js';
import { irALeccion } from '../../navegacion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Icono } from '../Icono.js';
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
    return (
      <View style={[estilos.vacioCaja, sombras.tarjeta]}>
        <Icono nombre="rev" tamano={20} color={colores.textoTenue} />
        <Text style={estilos.vacio}>Aún no has hecho ningún test de repaso.</Text>
      </View>
    );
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
    <View style={[estilos.grupo, sombras.tarjeta]}>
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
              style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.7 }]}
            >
              <View style={[estilos.notaCaja, sinFallos && estilos.notaCajaBien]}>
                <Text style={[estilos.nota, sinFallos && estilos.notaBien]}>
                  {intento.correctAnswers}/{intento.evaluatedAnswers}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.titulo} numberOfLines={1}>Repaso de {listaDeLecciones(intento.lessonIds)}</Text>
                <Text style={estilos.detalle} numberOfLines={desplegado ? undefined : 1}>
                  {fechaCorta(intento.createdAt)} · {resumen}
                </Text>
              </View>
              {sinFallos ? null : (
                <View style={desplegado && { transform: [{ rotate: '180deg' }] }}>
                  <Icono nombre="chevDown" tamano={18} color={colores.textoTenue} grosor={2.2} />
                </View>
              )}
            </Pressable>
            {desplegado ? (
              <View style={estilos.fallosLista}>
                {intento.failed.map((fallo) => (
                  <View key={fallo.questionId} style={estilos.fallo}>
                    <Text style={estilos.falloTexto}>{fallo.prompt}</Text>
                    {fallo.reviewLabel ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => ver(fallo)}
                        style={({ pressed }) => [estilos.enlace, pressed && { opacity: 0.75 }]}
                      >
                        <Icono nombre="play" tamano={12} color={colores.primario} />
                        <Text style={estilos.enlaceTexto}>{fallo.reviewLabel}</Text>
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
  vacioCaja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 16,
  },
  vacio: { flex: 1, ...letra.cuerpo, color: colores.textoSuave },
  grupo: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  fila: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  notaCaja: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: colores.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notaCajaBien: { backgroundColor: colores.primario },
  nota: { fontSize: 15, fontWeight: '800', color: colores.texto, fontVariant: ['tabular-nums'] },
  notaBien: { color: colores.sobrePrimario },
  titulo: { fontSize: 16, fontWeight: '600', color: colores.texto },
  detalle: { fontSize: 13, color: colores.textoSuave, lineHeight: 18 },
  fallosLista: { paddingBottom: 12, gap: 8 },
  fallo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colores.fondo,
    borderRadius: 10,
    padding: 10,
  },
  falloTexto: { flex: 1, fontSize: 14, color: colores.texto, lineHeight: 19 },
  enlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 18,
    backgroundColor: colores.oscuro,
  },
  enlaceTexto: { fontSize: 13, fontWeight: '700', color: colores.primario, fontVariant: ['tabular-nums'] },
});
