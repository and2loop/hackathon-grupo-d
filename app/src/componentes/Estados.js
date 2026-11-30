import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSesion } from '../sesion.js';
import { colores, medidas, sombras } from '../tema.js';
import { Boton } from './Boton.js';
import { Icono } from './Icono.js';
import { NATIVO } from './movimiento.js';

/**
 * Bloque gris que late suave: la pieza de las siluetas de carga.
 * @param {{ancho?: number|string, alto?: number, radio?: number, estilo?: any}} props
 */
function Hueso({ ancho = '100%', alto = 14, radio = 7, estilo }) {
  return <View style={[{ width: ancho, height: alto, borderRadius: radio, backgroundColor: colores.relleno }, estilo]} />;
}

/** Tarjeta blanca de la silueta. */
function Caja({ children, estilo }) {
  return <View style={[estilos.caja, sombras.tarjeta, estilo]}>{children}</View>;
}

/** Filas de una lista (baldosa + dos líneas). */
function Filas({ cuantas = 3 }) {
  return (
    <Caja estilo={{ paddingVertical: 4 }}>
      {Array.from({ length: cuantas }, (_, i) => (
        <View key={i} style={estilos.fila}>
          <Hueso ancho={40} alto={40} radio={11} />
          <View style={{ flex: 1, gap: 8 }}>
            <Hueso ancho="70%" />
            <Hueso ancho="45%" alto={11} />
          </View>
        </View>
      ))}
    </Caja>
  );
}

/** Forma de cada pantalla mientras carga: se parece a lo que va a aparecer. */
const FORMAS = {
  /** Inicio: la tarjeta grande de vídeo y una lista. */
  inicio: () => (
    <>
      <Caja estilo={{ padding: 0, overflow: 'hidden' }}>
        <Hueso alto={190} radio={0} />
        <View style={{ padding: 16, gap: 10 }}>
          <Hueso ancho={90} alto={20} radio={8} />
          <Hueso ancho="80%" alto={20} />
          <Hueso ancho="60%" />
          <Hueso alto={medidas.toque} radio={medidas.radioBoton} estilo={{ marginTop: 6 }} />
        </View>
      </Caja>
      <Hueso ancho={120} alto={18} estilo={{ marginTop: 8 }} />
      <Filas cuantas={2} />
    </>
  ),
  /** Cursos y Temario: tarjeta con anillo y lista. */
  cursos: () => (
    <>
      <Caja estilo={estilos.filaCaja}>
        <Hueso ancho={66} alto={66} radio={33} />
        <View style={{ flex: 1, gap: 10 }}>
          <Hueso ancho="75%" alto={18} />
          <Hueso ancho="50%" />
        </View>
      </Caja>
      <Filas cuantas={4} />
    </>
  ),
  /** Lección: vídeo 16:9, título, tres accesos y apartados. */
  leccion: () => (
    <>
      <Hueso alto={200} radio={medidas.radio} />
      <Hueso ancho="80%" alto={22} />
      <Hueso ancho="55%" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[0, 1, 2].map((i) => <Caja key={i} estilo={{ flex: 1, height: 100 }} />)}
      </View>
      <Filas cuantas={3} />
    </>
  ),
  /** Test: barra de avance y tarjeta con cuatro opciones. */
  test: () => (
    <>
      <Hueso alto={6} radio={3} />
      <Caja estilo={{ gap: 12 }}>
        <Hueso ancho={100} alto={12} />
        <Hueso ancho="90%" alto={20} />
        <Hueso ancho="60%" alto={20} />
        {[0, 1, 2, 3].map((i) => <Hueso key={i} alto={52} radio={medidas.radioBoton} />)}
      </Caja>
    </>
  ),
  /** Perfil: avatar, tres cifras y la lista de ajustes. */
  perfil: () => (
    <>
      <View style={[estilos.filaCaja, { paddingVertical: 8 }]}>
        <Hueso ancho={66} alto={66} radio={33} />
        <View style={{ flex: 1, gap: 10 }}>
          <Hueso ancho="60%" alto={22} />
          <Hueso ancho="45%" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[0, 1, 2].map((i) => <Caja key={i} estilo={{ flex: 1, height: 78 }} />)}
      </View>
      <Filas cuantas={3} />
    </>
  ),
  /** Tutor: tarjeta de la lección y dos mensajes. */
  chat: () => (
    <>
      <Caja estilo={estilos.filaCaja}>
        <Hueso ancho={36} alto={36} radio={18} />
        <View style={{ flex: 1, gap: 8 }}>
          <Hueso ancho="70%" />
          <Hueso ancho="45%" alto={11} />
        </View>
      </Caja>
      {[0, 1].map((i) => (
        <View key={i} style={[estilos.filaCaja, { paddingVertical: 10 }]}>
          <Hueso ancho={36} alto={36} radio={18} />
          <View style={{ flex: 1, gap: 8 }}>
            <Hueso ancho={60} alto={12} />
            <Hueso ancho="95%" />
            <Hueso ancho="70%" />
          </View>
        </View>
      ))}
    </>
  ),
  /** Lo demás: una tarjeta y una lista. */
  tarjetas: () => (
    <>
      <Caja estilo={{ gap: 10 }}>
        <Hueso ancho="60%" alto={18} />
        <Hueso />
        <Hueso ancho="85%" />
      </Caja>
      <Filas cuantas={3} />
    </>
  ),
};

/**
 * Silueta de carga (skeleton): la forma de la pantalla en gris, latiendo suave, en vez de un
 * círculo girando sobre una pantalla vacía. Parece que carga antes, sobre todo en 4G.
 * @param {{texto?: string, forma?: keyof typeof FORMAS}} props
 */
export function Cargando({ texto = 'Cargando…', forma = 'tarjetas' }) {
  const latido = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const bucle = Animated.loop(
      Animated.sequence([
        Animated.timing(latido, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVO }),
        Animated.timing(latido, { toValue: 0.55, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVO }),
      ]),
    );
    bucle.start();
    return () => bucle.stop();
  }, [latido]);
  const Forma = FORMAS[forma] ?? FORMAS.tarjetas;
  return (
    <Animated.View
      style={[estilos.silueta, { opacity: latido }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={texto}
    >
      <Forma />
    </Animated.View>
  );
}

/** Círculo girando, solo para el arranque de la app (antes de saber si hay sesión). */
export function Girando() {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator size="large" color={colores.primarioTexto} />
    </View>
  );
}

/**
 * Error con mensaje en español y botón de reintento. Si la API no responde, lo dice así
 * (en vez de «No se ha podido acceder al progreso guardado», que hacía pensar que se había perdido).
 */
export function ErrorConReintento({ error, onReintentar }) {
  const { conexion, baseUrl } = useSesion();
  return (
    <View style={estilos.centro}>
      <View style={estilos.circulo}>
        <Icono nombre={conexion ? 'alert' : 'refresh'} tamano={26} color={colores.error} grosor={2} />
      </View>
      <Text style={[estilos.texto, { color: colores.texto, fontWeight: '600' }]}>
        {conexion ? error?.message ?? 'Algo ha fallado.' : 'No hay conexión con el servidor.'}
      </Text>
      {conexion ? null : (
        <Text style={estilos.texto}>
          Tu progreso no se ha perdido. Comprueba que tienes internet y vuelve a intentarlo.
          {__DEV__ ? `\nAPI: ${baseUrl}` : ''}
        </Text>
      )}
      {onReintentar ? (
        <Boton titulo="Reintentar" icono="refresh" variante="secundario" onPress={onReintentar} />
      ) : null}
    </View>
  );
}

/** Marcador de una pantalla que aún no está hecha. Lo sustituye el hilo de esa pantalla. */
export function Pendiente({ nombre }) {
  return (
    <View style={estilos.centro}>
      <Text style={[estilos.texto, { fontSize: 17, color: colores.texto }]}>{nombre}</Text>
      <Text style={estilos.texto}>Pantalla en construcción.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  silueta: { gap: medidas.separacion },
  caja: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16 },
  filaCaja: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, minHeight: 220 },
  texto: { fontSize: 15, color: colores.textoSuave, textAlign: 'center', lineHeight: 21 },
  circulo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.errorSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
