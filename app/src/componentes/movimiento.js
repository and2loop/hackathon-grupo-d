import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, Platform, Pressable, UIManager } from 'react-native';
import { vibrar } from '../haptica.js';

/**
 * Movimiento común de la app: pulsar con muelle, aparecer, animar cambios de tamaño y números.
 * Todo dura menos de 300 ms y funciona igual en Expo Go y en el navegador.
 */

/** El driver nativo no existe en el navegador: allí se anima en JavaScript. */
export const NATIVO = Platform.OS !== 'web';

// Android con la arquitectura antigua necesita activar LayoutAnimation (en la nueva no hace nada).
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  try { UIManager.setLayoutAnimationEnabledExperimental(true); } catch { /* sin efecto */ }
}

/**
 * Anima el siguiente cambio de tamaño o de posición (desplegar una lista, aparecer un aviso).
 * Se llama justo antes del `setState` que cambia el layout. En el navegador no hace nada.
 */
export function animarLayout() {
  if (Platform.OS === 'web') return;
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
}

const PressableAnimado = Animated.createAnimatedComponent(Pressable);

/**
 * `Pressable` que se hunde con un muelle corto al pulsar (sin volverse transparente) y vibra
 * suave al soltar. Acepta las mismas props que `Pressable`, pero `style` debe ser un objeto o
 * una lista, no una función.
 * @param {{
 *   escala?: number,
 *   haptica?: false|'toque'|'seleccion'|'exito'|'error'|'aviso',
 *   style?: any,
 *   children?: any,
 *   onPress?: (evento: any) => void,
 *   onPressIn?: (evento: any) => void,
 *   onPressOut?: (evento: any) => void,
 *   disabled?: boolean,
 *   [prop: string]: any,
 * }} props
 */
export function Pulsable({ escala = 0.97, haptica = 'toque', style, children, onPress, onPressIn, onPressOut, disabled, ...resto }) {
  const valor = useRef(new Animated.Value(1)).current;

  function animar(destino) {
    Animated.spring(valor, {
      toValue: destino,
      useNativeDriver: NATIVO,
      speed: destino === 1 ? 24 : 50,
      bounciness: destino === 1 ? 7 : 0,
    }).start();
  }

  return (
    <PressableAnimado
      {...resto}
      disabled={disabled}
      onPressIn={(evento) => { animar(escala); onPressIn?.(evento); }}
      onPressOut={(evento) => { animar(1); onPressOut?.(evento); }}
      onPress={onPress ? (evento) => { if (haptica) vibrar(haptica); onPress(evento); } : undefined}
      style={[style, { transform: [{ scale: valor }] }]}
    >
      {children}
    </PressableAnimado>
  );
}

/**
 * Aparece con un fundido y un desplazamiento corto al montarse (o al cambiar `clave`).
 * @param {{children: any, clave?: string|number, desde?: 'abajo'|'derecha', retraso?: number, style?: any}} props
 */
export function Aparecer({ children, clave, desde = 'abajo', retraso = 0, style }) {
  const valor = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    valor.setValue(0);
    Animated.timing(valor, {
      toValue: 1,
      duration: 240,
      delay: retraso,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVO,
    }).start();
  }, [clave, retraso, valor]);
  const desplazamiento = valor.interpolate({ inputRange: [0, 1], outputRange: [desde === 'derecha' ? 18 : 10, 0] });
  const transform = desde === 'derecha' ? [{ translateX: desplazamiento }] : [{ translateY: desplazamiento }];
  return <Animated.View style={[style, { opacity: valor, transform }]}>{children}</Animated.View>;
}

/**
 * Número que va hacia `destino` en unos 600 ms (para anillos y cifras). Devuelve el valor de
 * cada momento; vuelve a pintar como mucho una vez por fotograma.
 * @param {number} destino
 * @param {number} [duracion]
 */
export function useNumeroAnimado(destino, duracion = 650) {
  const [actual, setActual] = useState(0);
  const valor = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const id = valor.addListener(({ value }) => setActual(value));
    Animated.timing(valor, {
      toValue: destino,
      duration: duracion,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => valor.removeListener(id);
  }, [destino, duracion, valor]);
  return actual;
}

/**
 * Valor animado de 0 a 1 que sigue a `destino` (para anchos de barras).
 * @param {number} destino de 0 a 1
 */
export function useProporcionAnimada(destino) {
  const valor = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(valor, {
      toValue: destino,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [destino, valor]);
  return valor;
}
