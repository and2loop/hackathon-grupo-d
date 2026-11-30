import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '../../haptica.js';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Boton } from '../Boton.js';
import { Icono } from '../Icono.js';
import { animarLayout, Pulsable } from '../movimiento.js';

const MINIMO = 1;
const MAXIMO = 30;
/** Preguntas del repaso rápido. */
const RAPIDO = 10;

/** Casilla redonda de una lección: número, título y marca. Toda la fila se pulsa. */
function FilaLeccion({ leccion, activa, onPress, ultima }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: activa }}
      accessibilityLabel={`${leccion.lessonId} ${leccion.title}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, !ultima && estilos.separador, pressed && { backgroundColor: 'rgba(17,17,20,0.03)' }]}
    >
      <View style={[estilos.casilla, activa && estilos.casillaActiva]}>
        {activa ? <Icono nombre="check" tamano={14} color="#FFFFFF" grosor={3} /> : null}
      </View>
      <Text style={estilos.numero}>{leccion.lessonId}</Text>
      <Text style={[estilos.tituloLeccion, activa && { fontWeight: '700' }]} numberOfLines={1}>{leccion.title}</Text>
    </Pressable>
  );
}

/**
 * «Nuevo test de repaso» (mockup 6, layout 1 · Generador), mejorado:
 * - arriba, el **repaso rápido** de un toque (todas las lecciones, 10 preguntas, lo fallado primero);
 * - debajo, el test a medida: lecciones con su título, agrupadas por módulo, y el número de preguntas.
 *   El mockup solo enseñaba «1.2», «1.3»… y obligaba a adivinar de qué iba cada una.
 * @param {{
 *   lecciones: Array<{lessonId: string, title: string, moduleId: string, moduleTitle: string, total: number}>,
 *   onGenerar: (peticion: {lessonIds: string[], count: number}) => void,
 *   generando?: boolean,
 *   error?: Error|null,
 * }} props
 */
export function Generador({ lecciones, onGenerar, generando = false, error = null }) {
  const [elegidas, setElegidas] = useState(() => new Set());
  const [cantidad, setCantidad] = useState(10);
  const [pedido, setPedido] = useState(null);

  const modulos = useMemo(() => {
    const porModulo = new Map();
    for (const leccion of lecciones) {
      if (!porModulo.has(leccion.moduleId)) {
        porModulo.set(leccion.moduleId, { moduleId: leccion.moduleId, title: leccion.moduleTitle, lecciones: [] });
      }
      porModulo.get(leccion.moduleId).lecciones.push(leccion);
    }
    return [...porModulo.values()];
  }, [lecciones]);

  const banco = lecciones
    .filter((leccion) => elegidas.has(leccion.lessonId))
    .reduce((suma, leccion) => suma + leccion.total, 0);

  function alternar(lessonId) {
    vibrar('seleccion');
    setElegidas((previas) => {
      const nuevas = new Set(previas);
      if (nuevas.has(lessonId)) nuevas.delete(lessonId);
      else nuevas.add(lessonId);
      return nuevas;
    });
  }

  function alternarModulo(modulo) {
    vibrar('seleccion');
    const ids = modulo.lecciones.map((leccion) => leccion.lessonId);
    const todas = ids.every((id) => elegidas.has(id));
    setElegidas((previas) => {
      const nuevas = new Set(previas);
      for (const id of ids) {
        if (todas) nuevas.delete(id);
        else nuevas.add(id);
      }
      return nuevas;
    });
  }

  function cambiarCantidad(nueva) {
    vibrar('seleccion');
    setCantidad(nueva);
  }

  function generar(tipo, peticion) {
    setPedido(tipo);
    onGenerar(peticion);
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={[estilos.rapido, sombras.tarjeta]}>
        <View style={estilos.rapidoFila}>
          <View style={estilos.rapidoIcono}>
            <Icono nombre="flame" tamano={22} color={colores.sobrePrimario} grosor={2} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.cabecera}>Repaso rápido</Text>
            <Text style={estilos.ayuda}>{RAPIDO} preguntas de todo el curso. Primero, las que fallaste.</Text>
          </View>
        </View>
        <Boton
          titulo="Repasar mis fallos"
          icono="spark"
          cargando={generando && pedido === 'rapido'}
          desactivado={generando && pedido !== 'rapido'}
          onPress={() => generar('rapido', { lessonIds: lecciones.map((l) => l.lessonId), count: RAPIDO })}
        />
      </View>

      <View style={[estilos.tarjeta, sombras.tarjeta]}>
        <View style={{ gap: 2 }}>
          <Text style={estilos.cabecera}>Test a medida</Text>
          <Text style={estilos.ayuda}>Elige qué lecciones repasar y cuántas preguntas.</Text>
        </View>

        {modulos.map((modulo) => {
          const todas = modulo.lecciones.every((leccion) => elegidas.has(leccion.lessonId));
          return (
            <View key={modulo.moduleId} style={{ gap: 4 }}>
              <View style={estilos.filaModulo}>
                <Text style={estilos.modulo} numberOfLines={2}>{modulo.moduleId}. {modulo.title}</Text>
                <Pulsable
                  accessibilityRole="button"
                  accessibilityLabel={`${todas ? 'Quitar' : 'Elegir'} todo el módulo ${modulo.moduleId}`}
                  onPress={() => alternarModulo(modulo)}
                  haptica={false}
                  hitSlop={6}
                  style={estilos.todo}
                >
                  <Text style={estilos.todoTexto}>{todas ? 'Quitar' : 'Todo'}</Text>
                </Pulsable>
              </View>
              <View style={estilos.grupo}>
                {modulo.lecciones.map((leccion, i) => (
                  <FilaLeccion
                    key={leccion.lessonId}
                    leccion={leccion}
                    activa={elegidas.has(leccion.lessonId)}
                    onPress={() => alternar(leccion.lessonId)}
                    ultima={i === modulo.lecciones.length - 1}
                  />
                ))}
              </View>
            </View>
          );
        })}

        <View style={estilos.filaCantidad}>
          <Text style={estilos.etiqueta}>Número de preguntas</Text>
          <View style={estilos.contador}>
            <Pulsable
              accessibilityRole="button"
              accessibilityLabel="Menos preguntas"
              disabled={cantidad <= MINIMO}
              haptica={false}
              escala={0.9}
              onPress={() => cambiarCantidad(Math.max(MINIMO, cantidad - (cantidad > 10 ? 5 : 1)))}
              style={[estilos.paso, cantidad <= MINIMO && { opacity: 0.35 }]}
            >
              <Icono nombre="minus" tamano={18} color={colores.texto} grosor={2.4} />
            </Pulsable>
            <Text style={estilos.cantidad} accessibilityLiveRegion="polite">{cantidad}</Text>
            <Pulsable
              accessibilityRole="button"
              accessibilityLabel="Más preguntas"
              disabled={cantidad >= MAXIMO}
              haptica={false}
              escala={0.9}
              onPress={() => cambiarCantidad(Math.min(MAXIMO, cantidad + (cantidad >= 10 ? 5 : 1)))}
              style={[estilos.paso, cantidad >= MAXIMO && { opacity: 0.35 }]}
            >
              <Icono nombre="plus" tamano={18} color={colores.texto} grosor={2.4} />
            </Pulsable>
          </View>
        </View>
        {banco > 0 && banco < cantidad ? (
          <Text style={estilos.ayuda}>Estas lecciones tienen {banco} preguntas: saldrán todas.</Text>
        ) : null}

        {error ? <Text style={estilos.error}>{error.message}</Text> : null}

        <Boton
          titulo={elegidas.size === 0
            ? 'Elige al menos una lección'
            : `Generar test (${elegidas.size} ${elegidas.size === 1 ? 'lección' : 'lecciones'})`}
          icono={elegidas.size > 0 ? 'spark' : undefined}
          variante="oscuro"
          desactivado={elegidas.size === 0 || (generando && pedido !== 'medida')}
          cargando={generando && pedido === 'medida'}
          onPress={() => {
            animarLayout();
            generar('medida', {
              lessonIds: lecciones.map((l) => l.lessonId).filter((id) => elegidas.has(id)),
              count: cantidad,
            });
          }}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  rapido: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 14 },
  rapidoFila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rapidoIcono: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 14 },
  cabecera: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colores.texto },
  ayuda: { ...letra.pequena, color: colores.textoSuave },
  filaModulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modulo: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: colores.textoSuave },
  todo: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: colores.primarioSuave },
  todoTexto: { fontSize: 13, fontWeight: '700', color: colores.primarioTexto },
  grupo: { backgroundColor: colores.fondo, borderRadius: 12, paddingHorizontal: 12 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  casilla: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#C7C7CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  casillaActiva: { backgroundColor: colores.progreso, borderColor: colores.progreso },
  numero: { width: 30, fontSize: 14, fontWeight: '800', color: colores.textoSuave, fontVariant: ['tabular-nums'] },
  tituloLeccion: { flex: 1, fontSize: 15, color: colores.texto },
  filaCantidad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.linea,
  },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  paso: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colores.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cantidad: {
    minWidth: 42,
    textAlign: 'center',
    fontSize: 19,
    fontWeight: '800',
    color: colores.texto,
    fontVariant: ['tabular-nums'],
  },
  error: { ...letra.cuerpo, color: colores.error },
});
