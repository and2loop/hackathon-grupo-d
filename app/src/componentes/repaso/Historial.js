import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { findSegment } from '../../catalogo.js';
import { irALeccion } from '../../navegacion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { vibrar } from '../../haptica.js';
import { Icono } from '../Icono.js';
import { animarLayout, NATIVO } from '../movimiento.js';
import { BotonMinuto } from '../test/Piezas.js';
import { fechaCorta, listaDeLecciones } from './util.js';

/** Flecha que gira con suavidad al desplegar. */
function Flecha({ abierta }) {
  const giro = useRef(new Animated.Value(abierta ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(giro, { toValue: abierta ? 1 : 0, duration: 220, useNativeDriver: NATIVO }).start();
  }, [abierta, giro]);
  const rotate = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <Icono nombre="chevDown" tamano={18} color={colores.textoTenue} grosor={2.2} />
    </Animated.View>
  );
}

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
              onPress={() => {
                vibrar('seleccion');
                animarLayout();
                setAbierto(desplegado ? null : intento.id);
              }}
              style={({ pressed }) => [estilos.fila, pressed && { backgroundColor: 'rgba(17,17,20,0.03)' }]}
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
              {sinFallos ? null : <Flecha abierta={desplegado} />}
            </Pressable>
            {desplegado ? (
              <View style={estilos.fallosLista}>
                {intento.failed.map((fallo) => (
                  <View key={fallo.questionId} style={estilos.fallo}>
                    <Text style={estilos.falloTexto}>{fallo.prompt}</Text>
                    {fallo.reviewLabel ? <BotonMinuto texto={fallo.reviewLabel} onPress={() => ver(fallo)} /> : null}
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
});
