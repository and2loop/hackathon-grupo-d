import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { vibrar } from '../haptica.js';
import { colores, sombras } from '../tema.js';
import { Icono } from './Icono.js';
import { NATIVO } from './movimiento.js';

/** Medidas de la isla: cada pestaña mide 68 × 52 y la isla tiene 6 de relleno. */
const ANCHO_PESTANA = 68;
const ALTO_PESTANA = 52;
const RELLENO = 6;
const HUECO = 4;
const ALTO_ISLA = ALTO_PESTANA + RELLENO * 2;

const ICONOS = { index: 'home', cursos: 'book', repaso: 'rev', perfil: 'user' };

/**
 * Espacio que ocupa la isla por abajo (0 fuera de las pestañas). Las pantallas lo suman a su margen
 * inferior para que la isla nunca tape un botón.
 */
const EspacioIsla = createContext(0);

/** @returns {number} alto que tapa la isla desde el borde de abajo, o 0 si no hay isla. */
export function useEspacioIsla() {
  return useContext(EspacioIsla);
}

/** Separación de la isla con el borde de abajo, respetando la zona segura del móvil. */
function separacionInferior(insets) {
  return Math.max(insets.bottom, 10) + 10;
}

/** Proveedor del espacio de la isla. Va en el layout de las pestañas. */
export function ProveedorIsla({ children }) {
  const insets = useSafeAreaInsets();
  return (
    <EspacioIsla.Provider value={ALTO_ISLA + separacionInferior(insets)}>{children}</EspacioIsla.Provider>
  );
}

/** `true` mientras el teclado está abierto (en Android la isla subiría con él). */
export function useTecladoAbierto() {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const mostrar = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setAbierto(true));
    const ocultar = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setAbierto(false));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);
  return abierto;
}

/** Icono de una pestaña: crece un poco con un muelle cuando la pestaña pasa a estar activa. */
function IconoPestana({ nombre, activa, color }) {
  const escala = useRef(new Animated.Value(activa ? 1.08 : 1)).current;
  useEffect(() => {
    Animated.spring(escala, { toValue: activa ? 1.08 : 1, useNativeDriver: NATIVO, speed: 20, bounciness: 10 }).start();
  }, [activa, escala]);
  return (
    <Animated.View style={{ transform: [{ scale: escala }] }}>
      <Icono nombre={nombre} tamano={23} color={color} grosor={activa ? 2.2 : 1.9} />
    </Animated.View>
  );
}

/**
 * Barra inferior en forma de isla flotante (mockup «Agrupado»): cápsula translúcida con sombra
 * suave (en el navegador, efecto cristal), separada de los bordes, y una píldora verde que se
 * desliza hasta la pestaña activa. Al cambiar de pestaña, vibra suave.
 * Se pasa a `<Tabs tabBar={…}>`.
 */
export function IslaNavegacion({ state, descriptors, emitter, navigateToTab, navigation }) {
  const insets = useSafeAreaInsets();
  const teclado = useTecladoAbierto();
  const posicion = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    Animated.spring(posicion, {
      toValue: state.index,
      useNativeDriver: NATIVO,
      speed: 18,
      bounciness: 6,
    }).start();
  }, [state.index, posicion]);

  if (teclado) return null;

  const desplazamiento = posicion.interpolate({
    inputRange: state.routes.map((_, i) => i),
    outputRange: state.routes.map((_, i) => i * (ANCHO_PESTANA + HUECO)),
  });

  return (
    <View pointerEvents="box-none" style={[estilos.capa, { bottom: separacionInferior(insets) }]}>
      <View style={[estilos.isla, sombras.flotante]} accessibilityRole="tablist">
        <Animated.View
          pointerEvents="none"
          style={[estilos.pildora, { transform: [{ translateX: desplazamiento }] }]}
        />
        {state.routes.map((ruta, i) => {
          const { options } = descriptors[ruta.key];
          const activa = state.index === i;
          const titulo = options.title ?? ruta.name;
          const color = activa ? colores.primarioTexto : colores.textoTenue;
          const pulsar = () => {
            const emisor = emitter ?? navigation;
            const evento = emisor?.emit?.({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
            if (!activa && !evento?.defaultPrevented) {
              vibrar('seleccion');
              if (navigateToTab) navigateToTab(ruta.key);
              else navigation?.navigate?.(ruta.name, ruta.params);
            }
          };
          return (
            <Pressable
              key={ruta.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              accessibilityLabel={titulo}
              onPress={pulsar}
              onLongPress={() => (emitter ?? navigation)?.emit?.({ type: 'tabLongPress', target: ruta.key })}
              style={({ pressed }) => [estilos.pestana, pressed && !activa && { opacity: 0.6 }]}
            >
              <IconoPestana nombre={ICONOS[ruta.name] ?? 'circle'} activa={activa} color={color} />
              <Text style={[estilos.etiqueta, { color }, activa && estilos.etiquetaActiva]}>{titulo}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  capa: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 20 },
  isla: {
    flexDirection: 'row',
    gap: HUECO,
    padding: RELLENO,
    borderRadius: ALTO_ISLA / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.7)',
    ...Platform.select({
      web: { backgroundColor: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(14px) saturate(180%)' },
      default: { backgroundColor: 'rgba(255,255,255,0.92)' },
    }),
  },
  pildora: {
    position: 'absolute',
    top: RELLENO,
    left: RELLENO,
    width: ANCHO_PESTANA,
    height: ALTO_PESTANA,
    borderRadius: ALTO_PESTANA / 2,
    backgroundColor: colores.primarioSuave,
  },
  pestana: {
    width: ANCHO_PESTANA,
    height: ALTO_PESTANA,
    borderRadius: ALTO_PESTANA / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  etiqueta: { fontSize: 11, fontWeight: '600' },
  etiquetaActiva: { fontWeight: '700' },
});
