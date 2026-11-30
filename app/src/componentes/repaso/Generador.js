import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, letra, medidas, sombras } from '../../tema.js';
import { Boton } from '../Boton.js';
import { Icono } from '../Icono.js';
import { Chip } from '../Piezas.js';

const MINIMO = 1;
const MAXIMO = 30;

/**
 * «Nuevo test de repaso» (mockup 6, layout 1 · Generador): casillas con las lecciones que tienen
 * banco, agrupadas por módulo, el número de preguntas y «Generar test».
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
    setElegidas((previas) => {
      const nuevas = new Set(previas);
      if (nuevas.has(lessonId)) nuevas.delete(lessonId);
      else nuevas.add(lessonId);
      return nuevas;
    });
  }

  function alternarModulo(modulo) {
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

  const titulos = lecciones.filter((leccion) => elegidas.has(leccion.lessonId));

  return (
    <View style={[estilos.tarjeta, sombras.tarjeta]}>
      <View style={{ gap: 2 }}>
        <Text style={estilos.cabecera}>Nuevo test de repaso</Text>
        <Text style={estilos.ayuda}>Elige qué lecciones repasar. Primero salen las preguntas que fallaste.</Text>
      </View>

      {modulos.map((modulo) => {
        const todas = modulo.lecciones.every((leccion) => elegidas.has(leccion.lessonId));
        return (
          <View key={modulo.moduleId} style={{ gap: 8 }}>
            <View style={estilos.filaModulo}>
              <Text style={estilos.modulo} numberOfLines={2}>{modulo.moduleId}. {modulo.title}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => alternarModulo(modulo)}
                hitSlop={8}
                style={({ pressed }) => [estilos.todo, pressed && { opacity: 0.6 }]}
              >
                <Text style={estilos.todoTexto}>{todas ? 'Quitar' : 'Todo'}</Text>
              </Pressable>
            </View>
            <View style={estilos.chips}>
              {modulo.lecciones.map((leccion) => {
                const activa = elegidas.has(leccion.lessonId);
                return (
                  <Chip
                    key={leccion.lessonId}
                    texto={leccion.lessonId}
                    activo={activa}
                    icono={activa ? 'check' : undefined}
                    onPress={() => alternar(leccion.lessonId)}
                  />
                );
              })}
            </View>
          </View>
        );
      })}

      {titulos.length > 0 ? (
        <View style={estilos.resumenSeleccion}>
          <Text style={estilos.resumenTexto} numberOfLines={3}>
            {titulos.map((leccion) => `${leccion.lessonId} ${leccion.title}`).join(' · ')}
          </Text>
        </View>
      ) : null}

      <View style={estilos.filaCantidad}>
        <Text style={estilos.etiqueta}>Número de preguntas</Text>
        <View style={estilos.contador}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Menos preguntas"
            disabled={cantidad <= MINIMO}
            onPress={() => setCantidad((n) => Math.max(MINIMO, n - (n > 10 ? 5 : 1)))}
            style={({ pressed }) => [estilos.paso, cantidad <= MINIMO && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
          >
            <Icono nombre="minus" tamano={18} color={colores.texto} grosor={2.4} />
          </Pressable>
          <Text style={estilos.cantidad} accessibilityLiveRegion="polite">{cantidad}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Más preguntas"
            disabled={cantidad >= MAXIMO}
            onPress={() => setCantidad((n) => Math.min(MAXIMO, n + (n >= 10 ? 5 : 1)))}
            style={({ pressed }) => [estilos.paso, cantidad >= MAXIMO && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
          >
            <Icono nombre="plus" tamano={18} color={colores.texto} grosor={2.4} />
          </Pressable>
        </View>
      </View>
      {banco > 0 && banco < cantidad ? (
        <Text style={estilos.ayuda}>Estas lecciones tienen {banco} preguntas: saldrán todas.</Text>
      ) : null}

      {error ? <Text style={estilos.error}>{error.message}</Text> : null}

      <Boton
        titulo={elegidas.size === 0 ? 'Elige al menos una lección' : 'Generar test'}
        icono={elegidas.size > 0 ? 'spark' : undefined}
        desactivado={elegidas.size === 0}
        cargando={generando}
        onPress={() => onGenerar({
          lessonIds: lecciones.map((l) => l.lessonId).filter((id) => elegidas.has(id)),
          count: cantidad,
        })}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 14 },
  cabecera: { fontSize: 18, fontWeight: '700', color: colores.texto },
  ayuda: { ...letra.pequena, color: colores.textoSuave, lineHeight: 18 },
  filaModulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modulo: { flex: 1, fontSize: 13, fontWeight: '700', color: colores.textoSuave },
  todo: { paddingHorizontal: 8, paddingVertical: 4 },
  todoTexto: { fontSize: 13, fontWeight: '700', color: colores.primarioTexto },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  resumenSeleccion: { backgroundColor: colores.fondo, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  resumenTexto: { fontSize: 12, color: colores.textoSuave, lineHeight: 17 },
  filaCantidad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.linea,
  },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  paso: {
    width: 42,
    height: 42,
    borderRadius: 10,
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
